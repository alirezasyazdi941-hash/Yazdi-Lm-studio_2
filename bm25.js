/* BM25 (Okapi) روی توکن‌های نرمال‌شده‌ی فارسی */
(function (root) {
  function BM25(docs, tokenize, opt) {
    opt = opt || {};
    this.k1 = opt.k1 || 1.5; this.b = opt.b == null ? 0.75 : opt.b;
    this.tok = tokenize;
    this.tf = []; this.len = []; this.df = new Map(); this.N = docs.length;
    var tot = 0;
    for (var i = 0; i < docs.length; i++) {
      var t = tokenize(docs[i]), m = new Map();
      for (var j = 0; j < t.length; j++) m.set(t[j], (m.get(t[j]) || 0) + 1);
      this.tf.push(m); this.len.push(t.length); tot += t.length;
      m.forEach(function (_, w) { this.df.set(w, (this.df.get(w) || 0) + 1); }, this);
    }
    this.avg = tot / Math.max(1, this.N);
  }
  BM25.prototype.scores = function (query) {
    var q = this.tok(query), s = new Float64Array(this.N);
    for (var qi = 0; qi < q.length; qi++) {
      var w = q[qi], df = this.df.get(w); if (!df) continue;
      var idf = Math.log(1 + (this.N - df + 0.5) / (df + 0.5));
      for (var i = 0; i < this.N; i++) {
        var f = this.tf[i].get(w); if (!f) continue;
        s[i] += idf * (f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + this.b * this.len[i] / this.avg));
      }
    }
    return s;
  };
  /* رتبه‌بندی: آرایه‌ی اندیس‌ها به ترتیب امتیاز نزولی (فقط امتیاز مثبت) */
  function rank(scores, k) {
    var idx = Array.from(scores.keys ? scores.keys() : scores.map(function (_, i) { return i; }));
    idx.sort(function (a, b) { return scores[b] - scores[a]; });
    return idx.filter(function (i) { return scores[i] > 0; }).slice(0, k || idx.length);
  }
  /* Reciprocal Rank Fusion */
  function rrf(rankings, weights, k) {
    k = k || 60; var m = new Map();
    rankings.forEach(function (r, ri) {
      var w = weights ? weights[ri] : 1;
      r.forEach(function (id, pos) { m.set(id, (m.get(id) || 0) + w / (k + pos + 1)); });
    });
    return Array.from(m.entries()).sort(function (a, b) { return b[1] - a[1]; });
  }
  function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  var api = { BM25: BM25, rank: rank, rrf: rrf, dot: dot };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FaSearch = api;
})(typeof window !== 'undefined' ? window : globalThis);
