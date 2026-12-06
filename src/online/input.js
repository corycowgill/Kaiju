// Reuse the shipped keyboard/mouse, controller and touch reader verbatim.
import { sanitizeInput } from './protocol.js';
export function sendOnlineInput(ctx, W, client, dt, enabled = true) {
  W.input.update(dt);
  const input = sanitizeInput({
    ...W.player.intent,
    faceYaw: ctx.player.yaw,
    skip: W.input.ui.skip,
    power: client.consumePower(),
  });
  const pad = ctx.input.pad;
  if (!input.power) {
    if (ctx.input.held('Digit1') || pad.pressed(2)) input.power = 'beam';
    else if (ctx.input.held('Digit2') || pad.pressed(13)) input.power = 'roar';
    else if (ctx.input.held('Digit3') || pad.pressed(3)) input.power = 'charge';
    else if (ctx.input.held('Space') || pad.pressed(5)) input.power = 'stomp';
    else if (input.finisher && !W.grapple.canFinisher(W.player)) input.power = 'ult';
  }
  if (!enabled) client.releaseInput();
  else client.input(input);
}
