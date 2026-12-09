/**
 * OpponentController contract.
 *
 * Any object conforming to this interface can drive one side of a duel
 * instead of a human socket.
 *
 * interface OpponentController {
 *   chooseMove(state: DuelState, playerId: 'a' | 'b'): 'strike' | 'mend' | 'special'
 * }
 *
 * state   – the current duel state (from createDuel / applyMoves)
 * playerId – which player this controller is driving ('a' or 'b')
 *
 * The duel runner calls chooseMove() just before the pick-timer expires.
 * It must return synchronously; a thrown error defaults to 'strike'.
 */

/**
 * LocalBot – stub. Replace with your own implementation.
 *
 * Usage:
 *   import { LocalBot } from './opponent.js';
 *   const bot = new LocalBot();
 *   const move = bot.chooseMove(state, 'b');
 *
 * Wire it into duelRunner.js via runnerOptions.opponentController.
 *
 * TODO: matchmaking swap – when a player has been queuing for
 *       config.duel.queueTimeoutMs, check DUEL_BOT_FALLBACK and, if true,
 *       replace the missing human with a LocalBot instance here.
 */
export class LocalBot {
  // eslint-disable-next-line no-unused-vars
  chooseMove(_state, _playerId) {
    throw new Error('not implemented');
  }
}
