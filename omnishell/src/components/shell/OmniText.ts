import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { SensorBridge } from '../../lib/bridge';

@customElement('omni-text')
export class OmniText extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100%;
    }
  `;

  @property({ type: String }) value = '';

  private async handleInput(e: Event) {
    const input = e.target as HTMLInputElement;
    this.value = input.value;
  }

  private async handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
        const result = await SensorBridge.getInstance().getText(this.value);
        console.log('Processed text:', result);
        this.value = ''; // Clear after send
        this.dispatchEvent(new CustomEvent('command-sent', { detail: { result } }));
    }
  }

  render() {
    return html`
      <input
        type="text"
        placeholder="Type a command..."
        class="input input-bordered w-full"
        .value="${this.value}"
        @input="${this.handleInput}"
        @keydown="${this.handleKeydown}"
      />
    `;
  }
}
