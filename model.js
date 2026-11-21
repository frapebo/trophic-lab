// Classic script, not an ES module: index.html loads it from file://, node --test requires it.
(function (root) {
  const TrophicModel = {};
  if (typeof module === 'object' && module.exports) module.exports = TrophicModel;
  else root.TrophicModel = TrophicModel;
})(this);
