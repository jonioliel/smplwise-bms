import { html, nothing, type TemplateResult } from 'lit';
import { wiskeyTechnicalLabel } from '../api/wiskey-refusal';

/**
 * WISKEY-REFUSAL-HE (2.70): WisKey's own code for whoever must quote it to support - folded away, never part of the sentence. Closed by
 * default, one line tall, so a control screen does not grow or scroll until somebody opens it.
 */
export function technicalDetails(code: string | null | undefined): TemplateResult | typeof nothing {
  return code ? html`<details class="wk-technical" data-wk-technical><summary>${wiskeyTechnicalLabel()}</summary><bdi dir="ltr"><code>${code}</code></bdi></details>` : nothing;
}
