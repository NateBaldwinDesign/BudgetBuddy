import { describe, expect, it } from 'vitest';
import { cleanBankDescription, parseChaseCheckingCsv } from './parseChaseCheckingCsv';

const HEADER = 'Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #';

describe('parseChaseCheckingCsv', () => {
  it('reads rows into plain dates, signed cents, and cleaned descriptions', () => {
    const text = [
      HEADER,
      'DEBIT,12/14/2026,"COFFEE SHOP #1234 DENVER CO        555555  12/13",-4.50,DEBIT_CARD,1000.25,,',
      'CREDIT,12/12/2026,"ACME INC.       PAYROLL                    PPD ID: 9999999999",2500.00,ACH_CREDIT, ,,',
      '',
    ].join('\n');
    expect(parseChaseCheckingCsv(text)).toEqual({
      format: 'checking',
      rows: [
        {
          date: '2026-12-14',
          description: 'Coffee Shop Denver CO',
          amountCents: -450,
          type: 'DEBIT_CARD',
          isTransfer: false,
          balanceCents: 100025,
        },
        {
          date: '2026-12-12',
          description: 'Acme Inc. Payroll',
          amountCents: 250000,
          type: 'ACH_CREDIT',
          isTransfer: false,
          balanceCents: null,
        },
      ],
      problems: [],
      latestBalance: { date: '2026-12-14', cents: 100025 },
    });
  });

  it('flags transfers between our own accounts', () => {
    const text = `${HEADER}\nDEBIT,12/10/2026,"Online Transfer to SAV ...1234 transaction#: 12345678901",-100.00,ACCT_XFER, ,,`;
    expect(parseChaseCheckingCsv(text).rows[0]).toMatchObject({ isTransfer: true });
  });

  it('reads columns by header, so a reordered file still works', () => {
    const text = 'Description,Amount,Posting Date,Type\nGROCERY STORE,-20.00,12/01/2026,DEBIT_CARD';
    expect(parseChaseCheckingCsv(text).rows[0]).toMatchObject({
      date: '2026-12-01',
      amountCents: -2000,
      balanceCents: null,
    });
  });

  it('lists rows it cannot read', () => {
    const text = `${HEADER}\nDEBIT,13/45/2026,STORE,-1.00,DEBIT_CARD,,,\nDEBIT,12/01/2026,STORE,abc,DEBIT_CARD,,,`;
    const result = parseChaseCheckingCsv(text);
    expect(result.rows).toEqual([]);
    expect(result.problems).toHaveLength(2);
  });

  it('recognizes a Chase credit card file', () => {
    const text =
      'Transaction Date,Post Date,Description,Category,Type,Amount,Memo\n12/01/2026,12/02/2026,STORE,Shopping,Sale,-5.00,';
    expect(parseChaseCheckingCsv(text)).toMatchObject({ format: 'creditCard', rows: [] });
  });

  it.each(['', 'Name,Total\nBob,5'])('calls %j an unknown file', (text) => {
    expect(parseChaseCheckingCsv(text)).toMatchObject({ format: 'unknown', rows: [] });
  });

  it('uses the newest balance', () => {
    const text = [
      HEADER,
      'DEBIT,12/01/2026,A,-1.00,DEBIT_CARD,50.00,,',
      'DEBIT,12/03/2026,B,-1.00,DEBIT_CARD,40.00,,',
      'DEBIT,12/04/2026,C,-1.00,DEBIT_CARD, ,,',
    ].join('\n');
    expect(parseChaseCheckingCsv(text).latestBalance).toEqual({ date: '2026-12-03', cents: 4000 });
  });
});

describe('cleanBankDescription', () => {
  it.each([
    ['POS DEBIT                BIG BOX #1234         PRESCOTT VAL AZ', 'Big Box Prescott Val AZ'],
    ['UTILITY COMPANY 555-123-4567 AZ        12/03', 'Utility Company AZ'],
    ['PHONE CO         ACH PMT                    PPD ID: 1234567890', 'Phone Co Ach Pmt'],
    ['ONLINE STORE     PURCHASE   INK      WEB ID: STOREID99', 'Online Store Purchase Ink'],
    [
      'REAL TIME TRANSFER RECD FROM ABA/CONTR BNK-123456789  FROM: VENMO REF: 12345678901234567 INFO: X',
      'Venmo',
    ],
    ['Payment to Chase card ending in 1234 12/05', 'Payment To Chase Card'],
    ['Zelle payment to Pat Smith JPM99a1b2cd3', 'Zelle Payment To Pat Smith'],
    ['7-ELEVEN', '7-Eleven'],
    ['Walmart00000000000000 800-555-0100 AR        12/08', 'Walmart AR'],
    ['WALMART.COM0000000000 AR 12/08', 'Walmart.Com AR'],
  ])('%j → %j', (input, expected) => {
    expect(cleanBankDescription(input)).toBe(expected);
  });
});
