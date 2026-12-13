use anchor_lang::prelude::*;
use anchor_lang::system_program;

// DEVNET ONLY. Never deploy to mainnet.
// Only the pinned SERVER_AUTHORITY keypair can call settle/cancel — still
// trusted (it chooses the winner), so this is not trustless.
// For a hackathon demo this is acceptable; production would need an oracle or multi-sig.

declare_id!("CM6nwimrXLZdARcuHhRxKTCLBRtx6p62ayWsBoFHrxzY");

/// Pinned server authority. Only this keypair may call settle/cancel.
/// Must match the public key of DUEL_AUTHORITY_KEYPAIR in server/.env:
/// JCHv5QJqh6wt2c2fQ6Ufemj7VfNfxmjjkychVz1o9wVb (bytes below are that address).
/// Rotating it requires a program upgrade (solana program deploy).
/// Byte array because anchor-lang 0.29's prelude has no usable pubkey! macro.
pub const SERVER_AUTHORITY: Pubkey = Pubkey::new_from_array([
    255, 123, 49, 79, 41, 239, 108, 10, 0, 147, 215, 128, 247, 188, 214, 18, 226, 94, 102, 252,
    169, 70, 50, 240, 73, 132, 198, 147, 121, 141, 174, 114,
]);

/// Deposit timeout: 10 minutes. After this, cancel is allowed even if only
/// one player has deposited.
const DEPOSIT_TIMEOUT_SECS: i64 = 10 * 60;

/// Platform fee: 15 % (15 / 100). Winner receives 85 %.
const FEE_BPS: u64 = 1500; // basis points, out of 10 000
const BPS_DENOM: u64 = 10_000;

#[program]
pub mod duel_escrow {
    use super::*;

    /// Create a match PDA. Creator deposits their wager immediately.
    /// Seeds: ["match", creator_pubkey, match_id_bytes]
    pub fn create_match(
        ctx: Context<CreateMatch>,
        wager_lamports: u64,
        match_id: [u8; 16],
    ) -> Result<()> {
        require!(wager_lamports > 0, DuelError::ZeroWager);

        // Transfer first (before mutable borrow of match_pda for field writes).
        let cpi_ctx = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.creator.to_account_info(),
                to: ctx.accounts.match_pda.to_account_info(),
            },
        );
        system_program::transfer(cpi_ctx, wager_lamports)?;

        let m = &mut ctx.accounts.match_pda;
        m.creator = ctx.accounts.creator.key();
        m.joiner = Pubkey::default();
        m.wager_lamports = wager_lamports;
        m.match_id = match_id;
        m.creator_deposited = true;
        m.joiner_deposited = false;
        m.created_at = Clock::get()?.unix_timestamp;
        m.bump = ctx.bumps.match_pda;

        Ok(())
    }

    /// Joiner deposits an equal wager.
    pub fn join_match(ctx: Context<JoinMatch>) -> Result<()> {
        require!(!ctx.accounts.match_pda.joiner_deposited, DuelError::AlreadyJoined);
        require!(ctx.accounts.match_pda.creator_deposited, DuelError::CreatorNotDeposited);
        require!(
            ctx.accounts.joiner.key() != ctx.accounts.match_pda.creator,
            DuelError::CannotJoinOwnMatch
        );
        let wager = ctx.accounts.match_pda.wager_lamports;
        let joiner_key = ctx.accounts.joiner.key();

        let cpi_ctx = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.joiner.to_account_info(),
                to: ctx.accounts.match_pda.to_account_info(),
            },
        );
        system_program::transfer(cpi_ctx, wager)?;

        let m = &mut ctx.accounts.match_pda;
        m.joiner = joiner_key;
        m.joiner_deposited = true;
        Ok(())
    }

    /// Settle: server authority pays winner 85 %, treasury 15 %, closes PDA.
    /// Only callable by the server authority key (checked via constraint).
    pub fn settle(ctx: Context<Settle>, winner: Pubkey) -> Result<()> {
        require_keys_eq!(
            ctx.accounts.authority.key(),
            SERVER_AUTHORITY,
            DuelError::UnauthorizedAuthority
        );
        let m = &ctx.accounts.match_pda;
        require!(m.creator_deposited && m.joiner_deposited, DuelError::NotFullyFunded);
        require!(
            winner == m.creator || winner == m.joiner,
            DuelError::InvalidWinner
        );

        let pool = m.wager_lamports
            .checked_mul(2)
            .ok_or(DuelError::ArithmeticOverflow)?;
        let fee = pool
            .checked_mul(FEE_BPS)
            .ok_or(DuelError::ArithmeticOverflow)?
            / BPS_DENOM;
        let winner_payout = pool
            .checked_sub(fee)
            .ok_or(DuelError::ArithmeticOverflow)?;
        let is_creator_winner = winner == m.creator;

        // Collect lamport amounts before any moves. Fails if the PDA does
        // not actually hold the full pool (e.g. lamports drained externally).
        let pda_info = ctx.accounts.match_pda.to_account_info();
        let _rent_remaining = pda_info
            .lamports()
            .checked_sub(winner_payout)
            .and_then(|r| r.checked_sub(fee))
            .ok_or(DuelError::NotFullyFunded)?;

        // Debit PDA for winner payout.
        **pda_info.lamports.borrow_mut() = pda_info.lamports()
            .checked_sub(winner_payout).ok_or(DuelError::NotFullyFunded)?;
        if is_creator_winner {
            **ctx.accounts.player_a.lamports.borrow_mut() = ctx.accounts.player_a.lamports()
                .checked_add(winner_payout).unwrap();
        } else {
            **ctx.accounts.player_b.lamports.borrow_mut() = ctx.accounts.player_b.lamports()
                .checked_add(winner_payout).unwrap();
        }

        // Debit PDA for fee.
        **pda_info.lamports.borrow_mut() = pda_info.lamports()
            .checked_sub(fee).ok_or(DuelError::NotFullyFunded)?;
        **ctx.accounts.treasury.lamports.borrow_mut() = ctx.accounts.treasury.lamports()
            .checked_add(fee).unwrap();

        // Drain rent back to creator.
        let remaining = pda_info.lamports();
        **pda_info.lamports.borrow_mut() = 0;
        **ctx.accounts.creator_refund.lamports.borrow_mut() = ctx.accounts.creator_refund.lamports()
            .checked_add(remaining).unwrap();

        Ok(())
    }

    /// Cancel: refund both deposits.
    pub fn cancel(ctx: Context<Cancel>) -> Result<()> {
        require_keys_eq!(
            ctx.accounts.authority.key(),
            SERVER_AUTHORITY,
            DuelError::UnauthorizedAuthority
        );
        let m = &ctx.accounts.match_pda;
        let now = Clock::get()?.unix_timestamp;
        let both_deposited = m.creator_deposited && m.joiner_deposited;
        let timed_out = (now - m.created_at) >= DEPOSIT_TIMEOUT_SECS;
        require!(!both_deposited || timed_out, DuelError::CannotCancelFullyFunded);

        let creator_deposited = m.creator_deposited;
        let joiner_deposited = m.joiner_deposited;
        let wager = m.wager_lamports;
        let pda_info = ctx.accounts.match_pda.to_account_info();

        if creator_deposited {
            **pda_info.lamports.borrow_mut() = pda_info.lamports()
                .checked_sub(wager).ok_or(DuelError::NotFullyFunded)?;
            **ctx.accounts.creator_refund.lamports.borrow_mut() = ctx.accounts.creator_refund.lamports()
                .checked_add(wager).unwrap();
        }
        if joiner_deposited {
            **pda_info.lamports.borrow_mut() = pda_info.lamports()
                .checked_sub(wager).ok_or(DuelError::NotFullyFunded)?;
            **ctx.accounts.joiner_refund.lamports.borrow_mut() = ctx.accounts.joiner_refund.lamports()
                .checked_add(wager).unwrap();
        }

        // Drain rent to creator.
        let remaining = pda_info.lamports();
        if remaining > 0 {
            **pda_info.lamports.borrow_mut() = 0;
            **ctx.accounts.creator_refund.lamports.borrow_mut() = ctx.accounts.creator_refund.lamports()
                .checked_add(remaining).unwrap();
        }

        Ok(())
    }
}

// ─── Accounts ────────────────────────────────────────────────────────────────

#[account]
pub struct MatchPda {
    pub creator: Pubkey,          // 32
    pub joiner: Pubkey,           // 32
    pub wager_lamports: u64,      // 8
    pub match_id: [u8; 16],       // 16
    pub creator_deposited: bool,  // 1
    pub joiner_deposited: bool,   // 1
    pub created_at: i64,          // 8
    pub bump: u8,                 // 1
}
// 8 (discriminator) + 32 + 32 + 8 + 16 + 1 + 1 + 8 + 1 = 107 bytes
impl MatchPda {
    pub const SIZE: usize = 8 + 32 + 32 + 8 + 16 + 1 + 1 + 8 + 1;
}

#[derive(Accounts)]
#[instruction(wager_lamports: u64, match_id: [u8; 16])]
pub struct CreateMatch<'info> {
    #[account(
        init,
        payer = creator,
        space = MatchPda::SIZE,
        seeds = [b"match", creator.key().as_ref(), &match_id],
        bump
    )]
    pub match_pda: Account<'info, MatchPda>,
    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct JoinMatch<'info> {
    #[account(
        mut,
        seeds = [b"match", match_pda.creator.as_ref(), &match_pda.match_id],
        bump = match_pda.bump,
    )]
    pub match_pda: Account<'info, MatchPda>,
    #[account(mut)]
    pub joiner: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(
        mut,
        seeds = [b"match", match_pda.creator.as_ref(), &match_pda.match_id],
        bump = match_pda.bump,
    )]
    pub match_pda: Account<'info, MatchPda>,
    /// Server authority — must sign.
    #[account(mut)]
    pub authority: Signer<'info>,
    /// Winner's account (player_a = creator, player_b = joiner).
    /// CHECK: We only transfer lamports; no data written.
    #[account(mut)]
    pub player_a: AccountInfo<'info>,
    /// CHECK: same.
    #[account(mut)]
    pub player_b: AccountInfo<'info>,
    /// CHECK: Treasury; only receives lamports.
    #[account(mut)]
    pub treasury: AccountInfo<'info>,
    /// CHECK: Rent refund goes back to creator.
    #[account(mut, address = match_pda.creator)]
    pub creator_refund: AccountInfo<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Cancel<'info> {
    #[account(
        mut,
        seeds = [b"match", match_pda.creator.as_ref(), &match_pda.match_id],
        bump = match_pda.bump,
    )]
    pub match_pda: Account<'info, MatchPda>,
    /// Server authority must sign cancel.
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: Refund target for creator.
    #[account(mut, address = match_pda.creator)]
    pub creator_refund: AccountInfo<'info>,
    /// CHECK: Refund target for joiner (may be default if never joined).
    #[account(mut)]
    pub joiner_refund: AccountInfo<'info>,
    pub system_program: Program<'info, System>,
}

// ─── Errors ──────────────────────────────────────────────────────────────────

#[error_code]
pub enum DuelError {
    #[msg("Wager must be greater than zero")]
    ZeroWager,
    #[msg("Match already has a joiner")]
    AlreadyJoined,
    #[msg("Creator has not deposited yet")]
    CreatorNotDeposited,
    #[msg("Cannot join your own match")]
    CannotJoinOwnMatch,
    #[msg("Match is not fully funded")]
    NotFullyFunded,
    #[msg("Winner must be creator or joiner")]
    InvalidWinner,
    #[msg("Cannot cancel a fully funded match (timeout not reached)")]
    CannotCancelFullyFunded,
    #[msg("Signer is not the pinned server authority")]
    UnauthorizedAuthority,
    #[msg("Arithmetic overflow in payout calculation")]
    ArithmeticOverflow,
}
