import {
  allowanceUsedIn,
  estimateTax,
  fullYears,
  isWithdrawalDue,
  latentGains,
  netPremiums,
  nextWithdrawalOn,
  proposedAmount,
  withdrawalSource,
} from './withdrawals';

describe('gains et montant', () => {
  it('retire la part de capital déjà rendue des versements', () => {
    const w = [{ platformId: 'linxea_spirit_2', doneOn: '2027-12-01', amount: 200, valueBefore: 2000, gainPart: 20 }];
    expect(netPremiums(1800, w)).toBe(1620);
    expect(latentGains(1700, 1620)).toBe(80);
    expect(latentGains(1500, 1620)).toBe(0);
  });

  it('propose tous les gains ou une part, à l’euro près', () => {
    expect(proposedAmount(180.7, { rule: 'gains' })).toBe(180);
    expect(proposedAmount(180.7, { rule: 'part_gains', gainsShare: 50 })).toBe(90);
  });
});

describe('impôt estimé', () => {
  it('assurance-vie de moins de 8 ans : 12,8 % + 17,2 % sur la part de gains seulement', () => {
    // Valeur 2 000, versé 1 800 : 10 % de gains. Retrait de 200 : 20 € de gains.
    const t = estimateTax('assurance_vie', 1, 200, 2000, 1800);
    expect(t.gainPart).toBe(20);
    expect(t.social).toBe(3.44);
    expect(t.incomeTax).toBe(2.56);
    expect(t.net).toBe(194);
    expect(t.blocked).toBeNull();
  });

  it('assurance-vie de plus de 8 ans : abattement de 4 600 € puis 7,5 %', () => {
    const t = estimateTax('assurance_vie', 9, 10000, 20000, 0, 0);
    expect(t.gainPart).toBe(10000);
    expect(t.incomeTax).toBe(405);
    expect(estimateTax('assurance_vie', 9, 10000, 20000, 0, 4600).incomeTax).toBe(750);
  });

  it('PEA : bloqué avant 5 ans, prélèvements sociaux seuls après', () => {
    expect(estimateTax('pea', 4, 100, 1000, 500).blocked).toMatch(/le fermerait/);
    const t = estimateTax('pea', 5, 100, 1000, 500);
    expect(t.blocked).toBeNull();
    expect(t.social).toBe(9.3);
    expect(t.incomeTax).toBe(0);
  });

  it('compte l’abattement déjà utilisé dans l’année', () => {
    expect(allowanceUsedIn(2035, [{ platformId: 'x', doneOn: '2035-03-01', amount: 1000, valueBefore: 5000, gainPart: 300 }])).toBe(300);
  });
});

describe('échéances', () => {
  it('suit le rythme à partir du premier versement', () => {
    expect(nextWithdrawalOn({ rhythm: '2ans' }, '2026-12-10', null)).toBe('2028-12-10');
    expect(nextWithdrawalOn({ rhythm: '2ans' }, '2026-12-10', '2028-11-20')).toBe('2030-12-10');
    expect(nextWithdrawalOn({ rhythm: '1an' }, '2026-12-10', '2027-12-12')).toBe('2028-12-10');
    expect(nextWithdrawalOn({ rhythm: 'inconnu' }, '2026-12-10', null)).toBeNull();
    expect(nextWithdrawalOn({ rhythm: 'date', withdrawalDate: '2029-06-01' }, '2026-12-10', null)).toBe('2029-06-01');
    expect(nextWithdrawalOn({ rhythm: 'date', withdrawalDate: '2029-06-01' }, '2026-12-10', '2029-06-02')).toBeNull();
  });

  it('est dû le jour de l’échéance', () => {
    expect(isWithdrawalDue('2028-12-10', new Date(2028, 11, 9))).toBe(false);
    expect(isWithdrawalDue('2028-12-10', new Date(2028, 11, 10))).toBe(true);
    expect(isWithdrawalDue(null)).toBe(false);
  });

  it('compte les années pleines', () => {
    expect(fullYears('2026-12-10', '2034-12-09')).toBe(7);
    expect(fullYears('2026-12-10', '2034-12-10')).toBe(8);
  });

  it('retire de l’assurance-vie, sinon du PEA', () => {
    const env = (id: string) => (id.includes('pea') ? 'pea' : 'assurance_vie') as 'pea' | 'assurance_vie';
    const pea = { platformId: 'trade_republic_pea', status: 'alimente', fundedOn: '2026-12-01' };
    const av = { platformId: 'linxea_spirit_2', status: 'alimente', fundedOn: '2026-12-10' };
    expect(withdrawalSource([pea, av], env)).toBe(av);
    expect(withdrawalSource([pea, { ...av, status: 'ouvert' }], env)).toBe(pea);
    expect(withdrawalSource([], env)).toBeNull();
  });
});
