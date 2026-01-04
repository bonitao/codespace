import { LitElement, html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { SensorBridge } from '../../lib/bridge';

@customElement('mic-button')
export class MicButton extends LitElement {
  static styles = css`
    :host {
      display: inline-block;
    }
  `;

  private async activateMic() {
    try {
        const stream = await SensorBridge.getInstance().getAudio();
        console.log('Mic active', stream);
        this.dispatchEvent(new CustomEvent('audio-active', { detail: { stream } }));
    } catch (e) {
        console.error('Mic error', e);
    }
  }

  render() {
    return html`
      <button class="btn btn-circle btn-primary" @click="${this.activateMic}">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-6 h-6">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 1.5a6 6 0 00-6 6v1.5a6 6 0 006 6v-1.5a6 6 0 00-6-6v1.5m6 7.5v3.75m3.75 0h7.5M12 1.5a6 6 0 00-6 6v1.5a6 6 0 006 6v-1.5a6 6 0 00-6-6v1.5" />
        </svg>
      </button>
    `;
  }
}
