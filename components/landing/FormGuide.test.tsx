import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FORM_GUIDE_ID, LYNK_FORM_TERMS } from '@/lib/lynkForm';
import { FormGuide } from './FormGuide';

const html = renderToStaticMarkup(<FormGuide />);

describe('FormGuide', () => {
  it('says the form is in English and gives every label with its meaning', () => {
    expect(html).toContain('Formulir bayarnya berbahasa Inggris');
    for (const term of LYNK_FORM_TERMS) {
      expect(html).toContain(term.en);
      expect(html).toContain(term.id);
    }
  });

  it('lists the labels in the order the buyer meets them on the Lynk form', () => {
    const order = ['Email', 'Name', 'Phone number', 'Select payment method', 'Confirm Method', 'I agree to the Terms of Use', 'Buy Now'];
    expect(LYNK_FORM_TERMS.map((t) => t.en)).toEqual(order);
    const positions = order.map((label) => html.indexOf(`>${label}<`));
    expect(positions.every((p) => p > -1)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('can be scrolled to from the help card, and needs no tap to read', () => {
    expect(html).toContain(`id="${FORM_GUIDE_ID}"`);
    expect(html).not.toContain('<details');
    expect(html).not.toContain('<button');
  });
});
