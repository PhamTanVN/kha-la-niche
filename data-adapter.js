(() => {
  const source = window.TIERS;
  const definitions = [
    { key: 'plankton', code: 'p' },
    { key: 'tooclever', code: 't' },
    { key: 'schooler', code: 's' },
    { key: 'rare', code: 'r' },
    { key: 'deepcut', code: 'd' },
    { key: 'krillion', code: 'k' }
  ];

  if (!source || Array.isArray(source) || !source.miss) {
    throw new Error('Current question data is missing the expected tier definitions.');
  }

  window.TIERS = definitions.map(definition => {
    const tier = source[definition.key];
    if (!tier) throw new Error(`Missing tier data: ${definition.key}`);
    if (!Number.isFinite(tier.depth)) throw new Error(`Missing depth for tier: ${definition.key}`);
    return { ...tier, ...definition, meters: tier.depth, zone: tier.depth, desc: tier.sub };
  });
  window.MISS_TIER = { ...source.miss, meters: 0, desc: source.miss.sub };
  window.VN_TOPICS = [];
})();
