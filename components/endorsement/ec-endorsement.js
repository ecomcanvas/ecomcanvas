import { define, depth } from './ec-core.js';

/**
 * <ec-endorsement>
 * On a mouse, the banner tilts towards the pointer and its title and faces
 * lift off the surface, with a soft light where the pointer is. It settles
 * back flat when the pointer leaves. Touch, keyboard and reduced motion get
 * a still banner. The movement is the library's depth() helper in ec-core.js.
 */
class EcEndorsement extends HTMLElement {
  #depth = null;

  connectedCallback() {
    const card = this.querySelector('.ec-endorse__card');
    if (!card || !this.hasAttribute('data-tilt')) return;
    this.#depth = depth(this, card, { max: 8 });
  }

  disconnectedCallback() {
    this.#depth?.();
    this.#depth = null;
  }

  /** Point the banner by hand: x and y from 0 to 1 across it. No arguments lets go. */
  tilt(x, y) {
    this.#depth?.point(x, y);
  }
}

define('ec-endorsement', EcEndorsement);
export default EcEndorsement;
