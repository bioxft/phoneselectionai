import test from 'node:test';
import assert from 'node:assert/strict';
import { PHONES_CATALOG } from '../data/phones';
import {
  calculateCartTotals,
  checkCodEligibility,
  computePriorityScore,
  formatPrice,
  getDisplayPhoneName,
  selectCandidatePhones,
} from './recommender';

test('selectCandidatePhones filters within budget and prioritizes gaming phones when heavy-gaming is selected', () => {
  const candidates = selectCandidatePhones(
    PHONES_CATALOG,
    25000,
    45000,
    'INR',
    'heavy-gaming',
    4
  );
  assert.ok(candidates.length >= 3);
  assert.ok(
    candidates.every((p) => p.basePriceInr >= 25000 && p.basePriceInr <= 45000),
    'All candidates should sit inside the ₹25,000–₹45,000 range'
  );
  const topIds = candidates.slice(0, 2).map((p) => p.id);
  assert.ok(
    topIds.includes('oneplus-13r') || topIds.includes('poco-x7-pro'),
    'Top gaming candidates should include OnePlus 13R or POCO X7 Pro'
  );
});

test('selectCandidatePhones prioritizes pro-camera in flagship USD bracket', () => {
  const candidates = selectCandidatePhones(
    PHONES_CATALOG,
    900,
    1500,
    'USD',
    'pro-camera',
    4
  );
  assert.ok(candidates.length >= 3);
  const topScore = computePriorityScore(candidates[0].scores, 'pro-camera');
  assert.ok(topScore >= 9.0);
});

test('selectCandidatePhones gracefully returns nearest candidates for very narrow budgets', () => {
  const candidates = selectCandidatePhones(
    PHONES_CATALOG,
    10000,
    11000,
    'INR',
    'all-rounder',
    4
  );
  assert.equal(candidates.length, 4);
});

test('calculateCartTotals computes subtotal, MATCH10 promo discount, tax, and free delivery correctly', () => {
  const totals = calculateCartTotals(
    [
      {
        id: 'c1',
        phoneId: 'oneplus-13r',
        name: 'OnePlus 13R 5G',
        brand: 'OnePlus',
        imageUrl: '/src/assets/images/phone_gaming_beast_1797004417933.jpg',
        variantId: '12-256',
        variantLabel: '12GB / 256GB',
        colorName: 'Nebula Noir',
        colorHex: '#0F172A',
        unitPriceInr: 42999,
        unitPriceUsd: 599,
        quantity: 1,
      },
    ],
    'INR',
    'MATCH10'
  );
  assert.equal(totals.subtotal, 42999);
  assert.equal(totals.discount, 4300);
  assert.equal(totals.shippingFee, 0);
  assert.equal(totals.freeDeliveryQualified, true);
  assert.equal(totals.tax, Math.round((42999 - 4300) * 0.05));
  assert.equal(totals.total, 42999 - 4300 + totals.tax);
});

test('checkCodEligibility enforces amount caps and postal code format', () => {
  const ok = checkCodEligibility(42000, 'INR', '560001');
  assert.equal(ok.eligible, true);

  const overCap = checkCodEligibility(129999, 'INR', '560001');
  assert.equal(overCap.eligible, false);

  const missingZip = checkCodEligibility(25000, 'INR', '');
  assert.equal(missingZip.eligible, false);
});

test('formatPrice formats INR and USD cleanly', () => {
  assert.equal(formatPrice(42999, 'INR'), '₹42,999');
  assert.equal(formatPrice(1299, 'USD'), '$1,299');
});

test('getDisplayPhoneName avoids duplicating brand prefixes', () => {
  assert.equal(getDisplayPhoneName('Google', 'Google Pixel 9a'), 'Google Pixel 9a');
  assert.equal(getDisplayPhoneName('Apple', 'iPhone 16 Pro'), 'Apple iPhone 16 Pro');
});
