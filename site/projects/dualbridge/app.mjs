// node_modules/@noble/hashes/_u64.js
var fromNumH = (n) => n / 2 ** 32 | 0;
var fromNumL = (n) => n >>> 0;
function setU64FromNum(view, byteOffset, n, isLE) {
  const h = fromNumH(n);
  const l = fromNumL(n);
  view.setUint32(byteOffset, isLE ? l : h, isLE);
  view.setUint32(byteOffset + 4, isLE ? h : l, isLE);
}

// node_modules/@noble/hashes/utils.js
function isBytes(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in a && a.BYTES_PER_ELEMENT === 1;
}
var atitle = (title) => title ? `"${title}" ` : "";
function anumber(n, title = "") {
  if (typeof n !== "number")
    throw new TypeError(atitle(title) + "expected number, got " + typeof n);
  if (!Number.isSafeInteger(n) || n < 0)
    throw new RangeError(atitle(title) + "expected integer >= 0, got " + n);
  return n;
}
function abool(value, title = "") {
  if (typeof value !== "boolean")
    throw new TypeError(atitle(title) + "expected boolean, got type=" + typeof value);
  return value;
}
function abytes(value, length, title = "") {
  if (isBytes(value) && (length === void 0 || value.length === length))
    return value;
  if (length !== void 0)
    anumber(length, "length");
  const bytes = isBytes(value);
  const ofLen = length !== void 0 ? ` of length ${length}` : "";
  const got = bytes ? `length=${value.length}` : `type=${typeof value}`;
  const message = atitle(title) + "expected Uint8Array" + ofLen + ", got " + got;
  if (!bytes)
    throw new TypeError(message);
  throw new RangeError(message);
}
function aexists(instance, checkFinished = true) {
  if (checkFinished !== true && checkFinished !== false)
    throw new TypeError('"checkFinished" expected boolean, got type=' + typeof checkFinished);
  if (instance.destroyed)
    throw new Error("hash was destroyed");
  if (checkFinished && instance.finished)
    throw new Error("digest() was already called");
}
function aoutput(out, instance) {
  abytes(out, void 0, "output");
  const min = instance.outputLen;
  if (!(out.length >= min)) {
    throw new RangeError('"output" expected length >= ' + min);
  }
}
function createView(arr) {
  return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
}
var hasHexBuiltin = /* @__PURE__ */ (() => (
  // @ts-ignore
  typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
))();
var hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
function bytesToHex(bytes) {
  abytes(bytes);
  if (hasHexBuiltin)
    return bytes.toHex();
  const batch = [];
  let hex = "";
  for (const byte of bytes) {
    batch.push(hexes[byte]);
    if (batch.length === 4096) {
      hex += batch.join("");
      batch.length = 0;
    }
  }
  return hex + batch.join("");
}
function _wrapShortHash(stateful, maxLen, direct, onlyDefaultOpts = false) {
  const U8_PROTOTYPE = Uint8Array.prototype;
  const GET_PROTOTYPE = Object.getPrototypeOf;
  const IS_VIEW = ArrayBuffer.isView;
  const HAS_OWN = Object.prototype.hasOwnProperty;
  const GET_TAG = Object.getOwnPropertyDescriptor(GET_PROTOTYPE(U8_PROTOTYPE), Symbol.toStringTag).get;
  const oneShot = (msg, opts) => (
    // These intrinsic checks cannot invoke input-controlled code: Proxies fail isView before
    // getPrototypeOf, while subclasses, Buffer, cross-realm views, and forged metadata stay on the
    // stateful path. Passing all checks guarantees a plain Uint8Array, so abytes(msg) is skipped.
    onlyDefaultOpts && opts !== void 0 || !IS_VIEW(msg) || GET_PROTOTYPE(msg) !== U8_PROTOTYPE || GET_TAG.call(msg) !== "Uint8Array" || HAS_OWN.call(msg, "length") || HAS_OWN.call(msg, "buffer") || HAS_OWN.call(msg, "byteOffset") || HAS_OWN.call(msg, "byteLength") || msg.length > maxLen ? stateful(msg, opts) : direct(msg, msg.length)
  );
  return Object.freeze(Object.assign(oneShot, stateful));
}
function _initHasher(hashC, hashCons, info) {
  const tmp = hashCons(void 0);
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.canXOF = tmp.canXOF;
  hashC.create = (opts) => hashCons(opts);
  if (info)
    Object.assign(hashC, info);
  return Object.freeze(hashC);
}
function _createHasher(hashCons, info) {
  const hashC = (msg, opts) => {
    const h = hashCons(opts);
    try {
      return h.update(msg).digest();
    } catch (error) {
      h.destroy();
      throw error;
    }
  };
  return _initHasher(hashC, hashCons, info);
}
var oidNist = (suffix) => ({
  // Current NIST hashAlgs suffixes used here fit in one DER subidentifier octet.
  // Larger suffix values would need base-128 OID encoding and a different length byte.
  oid: Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2, suffix])
});

// node_modules/@noble/hashes/_md.js
var HashMD = class {
  blockLen;
  outputLen;
  canXOF = false;
  padOffset;
  isLE;
  // For partial updates less than block size
  buffer;
  view;
  finished = false;
  length = 0;
  pos = 0;
  destroyed = false;
  constructor(blockLen, outputLen, padOffset, isLE) {
    anumber(blockLen, "blockLen");
    anumber(outputLen, "outputLen");
    anumber(padOffset, "padOffset");
    abool(isLE, "isLE");
    this.blockLen = blockLen;
    this.outputLen = outputLen;
    this.padOffset = padOffset;
    this.isLE = isLE;
    this.buffer = new Uint8Array(blockLen);
    this.view = createView(this.buffer);
  }
  update(data) {
    aexists(this);
    abytes(data);
    const { view, buffer, blockLen } = this;
    const len = data.length;
    let processed = false;
    for (let pos = 0; pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      if (take === blockLen) {
        if (len - pos < 2 * blockLen && data.byteLength - pos >= blockLen) {
          buffer.set(len === blockLen ? data : data.subarray(pos, pos + blockLen));
          this.process(view, 0);
          buffer.fill(0);
          pos += blockLen;
          processed = true;
          continue;
        }
        const dataView = createView(data);
        for (; blockLen <= len - pos; pos += blockLen)
          this.process(dataView, pos);
        processed = true;
        continue;
      }
      buffer.set(pos === 0 && take === len ? data : data.subarray(pos, pos + take), this.pos);
      this.pos += take;
      pos += take;
      if (this.pos === blockLen) {
        this.process(view, 0);
        this.pos = 0;
        processed = true;
      }
    }
    this.length += data.length;
    if (processed)
      this.roundClean();
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    this.finished = true;
    const { buffer, view, blockLen, isLE } = this;
    let { pos } = this;
    buffer[pos++] = 128;
    buffer.fill(0, pos);
    if (this.padOffset > blockLen - pos) {
      this.process(view, 0);
      buffer.fill(0);
    }
    setU64FromNum(view, blockLen - 8, this.length * 8, isLE);
    this.process(view, 0);
    this.roundClean();
    const len = this.outputLen;
    const outLen = len / 4;
    const state2 = this.get();
    if (len % 4 || outLen > state2.length)
      throw new Error("invalid outputLen");
    for (let i = 0, p = 0; i < outLen; i++, p += 4) {
      const w = state2[i];
      if (isLE) {
        out[p] = w;
        out[p + 1] = w >>> 8;
        out[p + 2] = w >>> 16;
        out[p + 3] = w >>> 24;
      } else {
        out[p] = w >>> 24;
        out[p + 1] = w >>> 16;
        out[p + 2] = w >>> 8;
        out[p + 3] = w;
      }
    }
  }
  digest() {
    const { buffer, outputLen } = this;
    this.digestInto(buffer);
    const res = buffer.slice(0, outputLen);
    this.destroy();
    return res;
  }
  _cloneIntoMeta(to) {
    const { buffer, length, finished, destroyed, pos } = this;
    to.destroyed = destroyed;
    to.finished = finished;
    to.length = length;
    to.pos = pos;
    if (pos)
      to.buffer.set(buffer);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
};
function _primeRoots(out, fn, check) {
  let h = 0;
  for (let p = 2, i = 0; i < out.length; p++) {
    let d = 2;
    while (p % d)
      d++;
    if (d === p) {
      const w = fn(p) % 1 * 2 ** 32 | 0;
      out[i++] = w;
      h = (h << 5) - h + w | 0;
    }
  }
  if (h !== check)
    throw new Error("invalid SHA2 constants");
  return out;
}
var SHA256_IV = /* @__PURE__ */ _primeRoots(
  /* @__PURE__ */ new Uint32Array(8),
  Math.sqrt,
  -1516613119
);

// node_modules/@noble/hashes/sha2.js
var SHA256_K = /* @__PURE__ */ _primeRoots(
  /* @__PURE__ */ new Int32Array(64),
  Math.cbrt,
  -366505483
);
var SHA256_W = /* @__PURE__ */ new Int32Array(/* @__PURE__ */ new ArrayBuffer(64));
var sha256OneShotBusy = false;
function setBig32(out, pos, word) {
  out[pos] = word >>> 24;
  out[pos + 1] = word >>> 16;
  out[pos + 2] = word >>> 8;
  out[pos + 3] = word;
}
var SHA256_S = /* @__PURE__ */ new Int32Array(8);
function sha256Compress(S, W) {
  let A = S[0], B = S[1], C = S[2], D = S[3], E = S[4], F = S[5], G = S[6], H = S[7];
  let T1 = 0, T2 = 0;
  for (let i = 0; i < 64; i += 2) {
    const j = i & 15;
    let w0 = W[j];
    if (i >= 16) {
      const W15 = W[j + 1 & 15], W2 = W[j + 14 & 15];
      w0 = (w0 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W[j + 9 & 15] + ((W2 >>> 17 | W2 << 15) ^ (W2 >>> 19 | W2 << 13) ^ W2 >>> 10) | 0) | 0;
      W[j] = w0;
    }
    T1 = ((H + SHA256_K[i] | 0) + w0 | 0) + (G ^ E & (F ^ G)) | 0;
    T1 = T1 + ((E >>> 6 | E << 26) ^ (E >>> 11 | E << 21) ^ (E >>> 25 | E << 7)) | 0;
    T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
    H = G;
    G = F;
    F = E;
    E = D + T1 | 0;
    D = C;
    C = B;
    B = A;
    A = T1 + T2 | 0;
    const j1 = i + 1 & 15;
    let w1 = W[j1];
    if (i >= 16) {
      const W15 = W[j1 + 1 & 15], W2 = W[j1 + 14 & 15];
      w1 = (w1 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W[j1 + 9 & 15] + ((W2 >>> 17 | W2 << 15) ^ (W2 >>> 19 | W2 << 13) ^ W2 >>> 10) | 0) | 0;
      W[j1] = w1;
    }
    T1 = ((H + SHA256_K[i + 1] | 0) + w1 | 0) + (G ^ E & (F ^ G)) | 0;
    T1 = T1 + ((E >>> 6 | E << 26) ^ (E >>> 11 | E << 21) ^ (E >>> 25 | E << 7)) | 0;
    T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
    H = G;
    G = F;
    F = E;
    E = D + T1 | 0;
    D = C;
    C = B;
    B = A;
    A = T1 + T2 | 0;
  }
  S[0] = A + S[0] | 0;
  S[1] = B + S[1] | 0;
  S[2] = C + S[2] | 0;
  S[3] = D + S[3] | 0;
  S[4] = E + S[4] | 0;
  S[5] = F + S[5] | 0;
  S[6] = G + S[6] | 0;
  S[7] = H + S[7] | 0;
}
function sha256OneShotCore(input2, len, IV, outputLen, W, S) {
  S.set(IV);
  for (let start2 = 0; ; start2 += 64) {
    const blockLen = Math.min(64, Math.max(0, len - start2));
    let pos = 0;
    for (; pos + 4 <= blockLen; pos += 4) {
      const offset = start2 + pos;
      W[pos >>> 2] = input2[offset] << 24 | input2[offset + 1] << 16 | input2[offset + 2] << 8 | input2[offset + 3];
    }
    for (let i = pos >>> 2; i < 16; i++)
      W[i] = 0;
    let word = 0;
    let shift = 24;
    for (; pos < blockLen; pos++, shift -= 8)
      word |= input2[start2 + pos] << shift;
    if (len >= start2 && blockLen < 64)
      W[pos >>> 2] = word | 128 << shift;
    const last = len - start2 < 56;
    if (last)
      W[15] = len * 8;
    sha256Compress(S, W);
    if (last)
      break;
  }
  const out = new Uint8Array(outputLen);
  for (let pos = 0; pos < outputLen; pos += 4)
    setBig32(out, pos, S[pos >>> 2]);
  return out;
}
function sha256HashOneShot(input2, len, IV, outputLen) {
  const shared = !sha256OneShotBusy;
  const W = shared ? SHA256_W : new Int32Array(16);
  const S = shared ? SHA256_S : new Int32Array(8);
  if (shared)
    sha256OneShotBusy = true;
  try {
    return sha256OneShotCore(input2, len, IV, outputLen, W, S);
  } finally {
    for (let i = 0; i < 16; i++)
      W[i] = 0;
    for (let i = 0; i < 8; i++)
      S[i] = 0;
    if (shared)
      sha256OneShotBusy = false;
  }
}
function sha256Wrap(stateful, IV) {
  const outputLen = stateful.outputLen;
  return _wrapShortHash(stateful, 119, (input2, len) => sha256HashOneShot(input2, len, IV, outputLen));
}
var SHA2_32B = class extends HashMD {
  // Chaining value in one Int32Array(8), updated in place by the shared sha256Compress().
  S;
  constructor(outputLen, IV) {
    super(64, outputLen, 8, false);
    const S = new Int32Array(8);
    S.set(IV);
    this.S = S;
  }
  get() {
    return this.S;
  }
  _cloneInto(to) {
    (to ||= new this.constructor()).S.set(this.S);
    return this._cloneIntoMeta(to);
  }
  process(view, offset) {
    for (let i = 0; i < 16; i++, offset += 4)
      SHA256_W[i] = view.getInt32(offset, false);
    sha256Compress(this.S, SHA256_W);
  }
  roundClean() {
    for (let i = 0; i < 16; i++)
      SHA256_W[i] = 0;
  }
  destroy() {
    this.destroyed = true;
    this.buffer.fill(0);
    for (let i = 0; i < 8; i++)
      this.S[i] = 0;
  }
};
var _SHA256 = class extends SHA2_32B {
  constructor() {
    super(32, SHA256_IV);
  }
};
var sha256 = /* @__PURE__ */ sha256Wrap(
  /* @__PURE__ */ _createHasher(() => new _SHA256(), /* @__PURE__ */ oidNist(1)),
  SHA256_IV
);

// agreements.mjs
var watermark = "SIMULATION \u2014 NOT A LEGALLY BINDING AGREEMENT";
var hashTerms = (terms) => bytesToHex(sha256(new TextEncoder().encode(terms)));
var currentAgreement = (state2, id) => state2.agreements.filter((item) => item.loanId === id).at(-1);
var readTerms = (agreement) => JSON.parse(agreement.canonicalTerms);
var validSnapshot = (agreement) => Boolean(agreement && hashTerms(agreement.canonicalTerms) === agreement.sha256);
var partiesFor = (agreement) => validSnapshot(agreement) ? readTerms(agreement).parties : [];
var visibleAgreements = (state2) => state2.agreements.filter((agreement) => partiesFor(agreement).some((party) => party.org === state2.org));
function approvalComplete(agreement) {
  return validSnapshot(agreement) && partiesFor(agreement).every((party) => agreement.consents.some((consent2) => consent2.partyId === party.id && consent2.agreementId === agreement.id && consent2.version === agreement.version && consent2.sha256 === agreement.sha256));
}
function makeAgreement({ loan, allocations, mode: mode2, companies: companies2, day, maturity, version, time, request }) {
  const parties = [{ id: "borrower", org: loan.org, name: companies2[loan.org].name, obligation: "Repay principal and financing cost at maturity." }];
  if (mode2 === "partner") {
    parties.push({ id: "partner", org: null, name: "Simulated working capital partner", obligation: "Provide principal upon funding." });
  } else {
    for (const allocation of allocations) {
      parties.push({
        id: "provider:" + allocation.provider,
        org: allocation.provider,
        name: companies2[allocation.provider].name,
        obligation: "Provide the agreed allocation. Principal and interest may be lost."
      });
    }
  }
  const canonicalTerms = JSON.stringify({
    notice: watermark,
    reference: loan.id,
    version,
    mode: mode2,
    currency: "USD",
    parties,
    allocations: allocations.map((item) => ({ id: item.id, provider: item.provider, principal: item.principal })),
    principal: loan.principal,
    grossProceeds: loan.principal,
    upfrontFee: 0,
    rate: loan.rate,
    rateBasis: loan.illustrative ? "basis points per 60-day term" : "simple annual basis points, 365-day year",
    providerInterest: loan.providerInterest ?? null,
    financeCost: loan.interest,
    settlementFee: loan.settlementFee ?? 0,
    totalRepayment: loan.total,
    schedule: { installments: 1, days: loan.days, fundingDate: day, maturity },
    expires: loan.expiry,
    governingLaw: "Placeholder. No governing-law selection in this simulation.",
    disputeHandling: "Placeholder for partner servicing and independent dispute review.",
    defaultHandling: "Placeholder for independent default review. Principal can be lost and committed cash can remain inaccessible."
  });
  return {
    id: request,
    loanId: loan.id,
    version,
    canonicalTerms,
    sha256: hashTerms(canonicalTerms),
    status: "draft",
    createdAt: time,
    consents: [],
    history: [{ action: "drafted", time, request }]
  };
}

// economics.mjs
var illustrativeTerms = {
  principal: 5e7,
  rate: 150,
  days: 60,
  fee: 0,
  interest: 75e4,
  total: 5075e4,
  providerInterest: 5e5,
  settlementFee: 25e4,
  serviceCost: 8e4,
  modeledRiskCost: 4e4,
  illustrative: true
};
var baseInvoice = 1e5;
var termCost = (principal, basisPoints) => Number((BigInt(principal) * BigInt(basisPoints) + 5000n) / 10000n);
var contribution = ({ grossFee, serviceCost, modeledRiskCost, realizedLoss }) => grossFee - serviceCost - Math.max(modeledRiskCost, realizedLoss);
var appliedCredit = (state2, org) => state2.credits.filter((item) => item.org === org).reduce((total, item) => total + item.amount, 0);
function calculateEconomics(state2, loan, allocations, request, settledAt) {
  const record = {
    loanId: loan.id,
    principal: loan.principal,
    grossFee: loan.settlementFee,
    serviceCost: loan.serviceCost,
    modeledRiskCost: loan.modeledRiskCost,
    realizedLoss: 0,
    settledAt,
    request
  };
  const modeledContribution = contribution(record);
  const pool = Math.max(0, Math.floor(modeledContribution / 2));
  const credits = allocations.filter((item) => item.creditOptIn).map((item) => {
    const proportional = Number(BigInt(pool) * BigInt(item.principal) / BigInt(loan.principal));
    return {
      id: request + ":" + item.provider,
      org: item.provider,
      loanId: loan.id,
      invoiceId: "ERP-" + item.provider,
      amount: Math.max(0, Math.min(proportional, baseInvoice - appliedCredit(state2, item.provider))),
      status: "applied",
      reason: "Opted-in provider share of positive settled contribution",
      request
    };
  }).filter((item) => item.amount > 0);
  const applied = credits.reduce((total, item) => total + item.amount, 0);
  return { record: {
    ...record,
    modeledContribution,
    pool,
    applied,
    unallocatedCredit: pool - applied,
    contributionAfterCredits: modeledContribution - applied
  }, credits };
}

// domain.mjs
var start = "2026-12-07";
var roles = ["Treasurer", "Controller", "Admin", "Partner reviewer", "Platform operations"];
var illustrativeBorrower = 10;
var illustrativeProvider = 11;
var pending = ["requested", "approved", "accepted", "agreement_draft", "agreement_signed"];
var date = (offset, from = start) => new Date(Date.parse(from) + offset * 864e5).toISOString().slice(0, 10);
var cents = (dollars) => dollars * 100;
var fixtures = [
  ["Northstar Fabrication", 120, -80, 40],
  ["Cedar Commerce", 180, 20, 90],
  ["Atlas Software", 500, 420, 200],
  ["Harbor Logistics", 700, 550, 300],
  ["Juniper Labs", 280, 240, 150],
  ["Summit Services", 900, 780, 500],
  ["Maple Health Ops", 410, 340, 250],
  ["Riverline Media", 300, 260, 180],
  ["Orion Components", 650, 580, 400],
  ["Pine Systems", 350, 310, 200],
  ["Illustrative \xB7 Ash Foundry", 700, 600, 350],
  ["Illustrative \xB7 Beacon Systems", 1300, 1200, 400]
];
var companies = fixtures.map(([name, cash2, min, reserve2], id) => ({
  id,
  name,
  cash: cents(cash2 * 1e3),
  reserve: cents(reserve2 * 1e3),
  moves: (id === 0 ? [-20, -35, -45, -40, -60, 20, 45, 55, 40, 20, 10, 15, 15] : [0, 0, min - cash2, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]).map((value) => cents(value * 1e3))
}));
function seed() {
  return {
    version: 2,
    org: 0,
    role: "Treasurer",
    day: start,
    scenario: "base",
    reserves: {},
    loans: [],
    journals: [],
    audit: [],
    agreements: [],
    economics: [],
    credits: [],
    platformJournals: [],
    invoices: companies.flatMap((org) => [...["AR", "AP"].map((direction2) => ({
      id: direction2 + "-" + org.id + "-100",
      org: org.id,
      direction: direction2,
      expected: date(-7),
      due: date(-7),
      amount: cents(6e3),
      counterparty: "Counterparty 0",
      paid: true
    })), ...org.moves.flatMap((movement, week) => {
      const receipts = cents(3e4) + Math.max(0, movement);
      const bills = receipts - movement - cents(13e3);
      return ["AR", "AP"].map((direction2, index) => ({
        id: direction2 + "-" + org.id + "-" + (101 + week),
        org: org.id,
        direction: direction2,
        expected: date(week * 7 + (index ? 4 : 3)),
        due: date(week * 7 + 2),
        amount: index ? bills : receipts,
        counterparty: (index ? "Supplier " : "Customer ") + (week + 1)
      }));
    })])
  };
}
function forecast(state2, id = state2.org, scenario = state2.scenario, funded = true) {
  let balance = companies[id].cash;
  return companies[id].moves.map((_, week) => {
    const first = date(week * 7), last = date(week * 7 + 6);
    const records = state2.invoices.filter((item) => !item.paid && item.org === id && item.expected <= last && (week === 0 || item.expected >= first));
    const receipts = records.filter((item) => item.direction === "AR").reduce((total, item) => total + Math.round(item.amount * { base: 100, downside: 95, upside: 105 }[scenario] / 100), 0);
    const suppliers = records.filter((item) => item.direction === "AP").reduce((total, item) => total + item.amount, 0);
    const payroll = cents(11e3), other = cents(2e3);
    const opening = balance;
    const cash2 = funded ? state2.journals.filter((journal) => journal.org === id && journal.date >= first && journal.date <= last).flatMap((journal) => journal.lines.filter((line2) => line2.account === "Cash")) : [];
    const collections = funded ? state2.loans.filter((item) => item.provider === id && item.status === "deployed" && item.due >= first && item.due <= last).reduce((total, item) => total + item.principal + item.interest, 0) : 0;
    const financing = cash2.reduce((total, line2) => total + line2.debit - line2.credit, collections);
    const repayment = funded ? state2.loans.filter((loan) => loan.org === id && loan.status === "funded" && loan.due >= first && loan.due <= last).reduce((total, loan) => total + loan.total, 0) : 0;
    balance += receipts - suppliers - payroll - other + financing - repayment;
    return { first, last, opening, receipts, suppliers, payroll, other, financing, repayment, balance, records };
  });
}
var reserve = (state2, id = state2.org) => state2.reserves[id] ?? companies[id].reserve;
var minimum = (state2, id = state2.org, scenario = state2.scenario, funded = true) => Math.min(companies[id].cash, ...forecast(state2, id, scenario, funded).map((week) => week.balance));
var gap = (state2) => Math.max(0, reserve(state2) - minimum(state2));
var surplus = (state2) => Math.max(0, Math.min(minimum(state2), minimum(state2, state2.org, "downside")) - reserve(state2) - state2.loans.filter((loan) => loan.provider === state2.org && loan.status === "committed").reduce((total, loan) => total + loan.principal, 0));
var cash = (state2, id = state2.org) => companies[id].cash + state2.journals.filter((journal) => journal.org === id).flatMap((journal) => journal.lines).filter((line2) => line2.account === "Cash").reduce((total, line2) => total + line2.debit - line2.credit, 0);
var quote = (principal, rate) => {
  const interest = Number((BigInt(principal) * BigInt(rate) * 60n + 1825000n) / 3650000n);
  return { principal, rate, interest, total: principal + interest, fee: 0, days: 60 };
};
var line = (account, debit = 0, credit = 0) => ({ account, debit, credit });
var assert = (condition, message) => {
  if (!condition) throw Error(message);
};
function mutate(state2, action, values = {}, request = crypto.randomUUID()) {
  if (state2.audit.some((event) => event.request === request)) return state2;
  const next = structuredClone(state2);
  let loan = next.loans.find((item) => item.id === values.id && item.org === state2.org && item.provider === void 0);
  let previous = loan?.status;
  let after = values.value;
  const time = (/* @__PURE__ */ new Date()).toISOString();
  let agreement = currentAgreement(next, values.id);
  const journal = (org, lines) => next.journals.push({ org, lines, date: state2.day, loan: loan.id, action, request });
  switch (action) {
    case "organization":
      assert(companies[after], "Unknown organization");
      previous = state2.org;
      next.org = after;
      break;
    case "scenario":
      assert(["base", "downside", "upside"].includes(after), "Unknown scenario");
      previous = state2.scenario;
      next.scenario = after;
      break;
    case "role":
      assert(roles.includes(after), "Unknown role");
      previous = state2.role;
      next.role = after;
      break;
    case "date":
      assert(/^\d{4}-\d{2}-\d{2}$/.test(after) && after >= state2.day && Number.isFinite(Date.parse(after)), "Choose a later demo date");
      previous = state2.day;
      next.day = after;
      break;
    case "reserve":
      assert(Number.isSafeInteger(after) && after >= 0, "Enter a valid reserve");
      previous = reserve(state2);
      next.reserves[state2.org] = after;
      break;
    case "invoice": {
      const invoice = next.invoices.find((item) => item.id === values.id && item.org === state2.org && !item.paid);
      assert(invoice && /^\d{4}-\d{2}-\d{2}$/.test(after) && Number.isFinite(Date.parse(after)), "Choose a valid expected date");
      previous = invoice.expected;
      invoice.expected = after;
      break;
    }
    case "request":
    case "request-illustrative":
      assert(values.consent && (action === "request" ? [600, 900].includes(values.rate) && gap(state2) > 0 : state2.org === illustrativeBorrower), "Select an eligible offer and confirm consent");
      assert(values.expiry >= state2.day, "Quote expired");
      assert(!next.loans.some((item) => item.org === state2.org && [...pending, "funded", "defaulted"].includes(item.status)), "An active financing request already exists");
      loan = {
        id: request,
        org: state2.org,
        ...action === "request" ? quote(gap(state2), values.rate) : illustrativeTerms,
        status: "requested",
        expiry: values.expiry,
        history: []
      };
      next.loans.push(loan);
      previous = "draft";
      break;
    case "approve":
    case "decline":
      assert(loan?.status === "requested", "Request must be pending");
      loan.status = action === "approve" ? "approved" : "declined";
      break;
    case "cancel":
      assert(pending.includes(loan?.status), "Only an unfunded request can be canceled");
      loan.status = "canceled";
      if (agreement) {
        agreement.status = "canceled";
        agreement.history.push({ action, time, request });
      }
      break;
    case "accept":
      assert(loan?.status === "approved" && state2.day <= loan.expiry, "An approved, unexpired quote is required");
      loan.status = "accepted";
      break;
    case "draft-agreement":
    case "amend-agreement": {
      const amending = action === "amend-agreement";
      assert(loan && state2.day <= loan.expiry && (amending ? ["agreement_draft", "agreement_signed"].includes(loan.status) : loan.status === "accepted"), "An accepted, unexpired loan is required");
      const mode2 = values.mode ?? agreement?.mode ?? (agreement && readTerms(agreement).mode);
      assert(["partner", "network"].includes(mode2) && (!loan.illustrative || mode2 === "network"), "Select an eligible financing mode");
      const allocations = mode2 === "network" ? next.loans.filter((item) => item.org === loan.org && item.status === "committed") : [];
      assert(mode2 === "partner" || (loan.rate === 600 || loan.illustrative) && allocations.reduce((sum, item) => sum + item.principal, 0) === loan.principal, "Network agreement requires full commitments and compatible pricing");
      if (agreement) {
        agreement.status = "superseded";
        agreement.history.push({ action: "superseded", time, request });
      }
      agreement = makeAgreement({
        loan,
        allocations,
        mode: mode2,
        companies,
        day: state2.day,
        maturity: date(loan.days, state2.day),
        version: (agreement?.version ?? 0) + 1,
        time,
        request
      });
      next.agreements.push(agreement);
      loan.status = "agreement_draft";
      break;
    }
    case "approve-agreement": {
      assert(validSnapshot(agreement) && agreement.status === "draft" && agreement.version === Number(values.version) && agreement.id === values.agreementId, "The exact current draft agreement is required");
      const terms = readTerms(agreement);
      assert(values.consent && terms.expires >= state2.day, "An unexpired agreement and explicit consent are required");
      const party = partiesFor(agreement).find((item) => item.id === values.party);
      const partner = party?.id === "partner" && state2.role === "Partner reviewer" && loan?.org === state2.org;
      assert(party && (party.org === state2.org && state2.role === "Treasurer" || partner), "Switch to the authorized company and role");
      assert(!agreement.consents.some((item) => item.partyId === party.id), "This party already approved this version");
      agreement.consents.push({
        agreementId: agreement.id,
        version: agreement.version,
        sha256: agreement.sha256,
        partyId: party.id,
        actorId: state2.role + " \xB7 " + companies[state2.org].name,
        acceptedAt: time,
        request,
        creditOptIn: Boolean(values.creditOptIn)
      });
      agreement.history.push({ action: "approved", party: party.id, time, request });
      if (approvalComplete(agreement)) {
        agreement.status = "signed";
        const borrowerLoan = next.loans.find((item) => item.id === agreement.loanId);
        assert(borrowerLoan?.status === "agreement_draft", "Borrower workflow no longer accepts approvals");
        borrowerLoan.status = "agreement_signed";
        if (!loan) borrowerLoan.history.push({ action, date: state2.day, status: borrowerLoan.status });
      }
      after = agreement.status;
      break;
    }
    case "fund":
    case "fund-network": {
      assert(loan?.status === "agreement_signed" && agreement?.status === "signed" && approvalComplete(agreement) && state2.day <= loan.expiry, "A valid signed, unexpired agreement is required");
      const terms = readTerms(agreement);
      assert(terms.reference === loan.id && terms.version === agreement.version && terms.principal === loan.principal && terms.financeCost === loan.interest && terms.totalRepayment === loan.total && terms.rate === loan.rate && terms.settlementFee === (loan.settlementFee ?? 0) && terms.providerInterest === (loan.providerInterest ?? null) && terms.schedule.days === loan.days && terms.schedule.fundingDate === state2.day && terms.expires >= state2.day && terms.mode === (action === "fund-network" ? "network" : "partner"), "Funding terms changed. Revise and re-approve the agreement.");
      const allocations = terms.allocations.map((allocation) => next.loans.find((item) => item.id === allocation.id && item.org === loan.org && item.provider === allocation.provider && item.principal === allocation.principal && item.status === "committed"));
      assert(allocations.every(Boolean), "A signed allocation is no longer available");
      if (action === "fund-network") {
        assert(
          allocations.reduce((sum, item) => sum + item.principal, 0) === loan.principal,
          "Network funding requires full signed commitments"
        );
        for (const allocation of allocations) {
          const provider = allocation.provider;
          const withoutAllocation = { ...next, org: provider, loans: next.loans.filter((item) => item.id !== allocation.id) };
          assert(
            surplus(withoutAllocation) >= allocation.principal && cash(next, provider) >= allocation.principal,
            "A provider no longer has enough stress-tested capacity"
          );
        }
      }
      loan.status = "funded";
      loan.due = date(loan.days, state2.day);
      journal(state2.org, [line("Cash", loan.principal), line("Loan Payable", 0, loan.principal)]);
      agreement.status = "funded";
      agreement.history.push({ action, time, request });
      const providerInterest = loan.providerInterest ?? loan.interest;
      let interestRemaining = providerInterest;
      allocations.forEach((allocation, index) => {
        allocation.interest = index === allocations.length - 1 ? interestRemaining : Number(BigInt(providerInterest) * BigInt(allocation.principal) / BigInt(loan.principal));
        interestRemaining -= allocation.interest;
        allocation.due = loan.due;
        allocation.status = "deployed";
        allocation.loanId = loan.id;
        allocation.creditOptIn = agreement.consents.some((item) => item.partyId === "provider:" + allocation.provider && item.creditOptIn);
        journal(allocation.provider, [line("Loan Receivable", allocation.principal), line("Cash", 0, allocation.principal)]);
        next.audit.push({ org: allocation.provider, actor: state2.role, time: (/* @__PURE__ */ new Date()).toISOString(), action, request, previous: "committed", after: "deployed" });
      });
      if (action === "fund") {
        for (const allocation of next.loans.filter((item) => item.org === state2.org && item.status === "committed")) {
          allocation.status = "released";
          next.audit.push({ org: allocation.provider, actor: state2.role, time: (/* @__PURE__ */ new Date()).toISOString(), action, request, previous: "committed", after: "released" });
        }
      }
      break;
    }
    case "repay": {
      assert(loan?.status === "funded" && state2.day >= loan.due, "Repayment opens at maturity");
      assert(cash(state2) >= loan.total, "Insufficient cash");
      loan.status = "repaid";
      journal(state2.org, [line("Loan Payable", loan.principal), line("Interest Expense", loan.interest), line("Cash", 0, loan.total)]);
      const deployed = next.loans.filter((item) => item.loanId === loan.id && item.status === "deployed");
      for (const allocation of deployed) {
        allocation.status = "settled";
        journal(allocation.provider, [
          line("Cash", allocation.principal + allocation.interest),
          line("Loan Receivable", 0, allocation.principal),
          line("Interest Income", 0, allocation.interest)
        ]);
        next.audit.push({ org: allocation.provider, actor: state2.role, time: (/* @__PURE__ */ new Date()).toISOString(), action, request, previous: "deployed", after: "settled" });
      }
      if (agreement) {
        agreement.status = "settled";
        agreement.history.push({ action, time, request });
      }
      if (loan.illustrative) {
        assert(
          deployed.reduce((sum, item) => sum + item.principal + item.interest, loan.settlementFee) === loan.total,
          "Platform settlement does not reconcile"
        );
        assert(!next.economics.some((item) => item.loanId === loan.id), "Economics already settled");
        const { record, credits } = calculateEconomics(next, loan, deployed, request, time);
        next.economics.push(record);
        next.credits.push(...credits);
        next.platformJournals.push({
          loan: loan.id,
          request,
          date: state2.day,
          lines: [line("Simulated Platform Cash", loan.settlementFee), line("Simulated Service Fee Revenue", 0, loan.settlementFee)]
        });
        for (const credit of credits) next.audit.push({
          org: credit.org,
          actor: "Simulated billing policy",
          time,
          action: "apply-subscription-credit",
          request,
          previous: 0,
          after: credit.amount
        });
      }
      break;
    }
    case "default": {
      assert(loan?.status === "funded" && state2.day > loan.due && currentAgreement(next, loan.id)?.status === "funded" && readTerms(agreement).mode === "network", "Only an overdue network loan can enter the default simulation");
      loan.status = "defaulted";
      agreement.status = "defaulted";
      agreement.history.push({ action, time, request });
      for (const allocation of next.loans.filter((item) => item.loanId === loan.id && item.status === "deployed")) {
        allocation.status = "defaulted";
        allocation.loss = allocation.principal;
        journal(allocation.provider, [line("Simulated Principal Loss", allocation.principal), line("Loan Receivable", 0, allocation.principal)]);
        next.audit.push({ org: allocation.provider, actor: state2.role, time, action, request, previous: "deployed", after: "defaulted" });
      }
      break;
    }
    case "commit-illustrative":
    case "commit": {
      const illustrative = action === "commit-illustrative";
      const target = illustrative ? illustrativeBorrower : values.target;
      const limit = illustrative ? state2.org === illustrativeProvider && !next.loans.some((item) => item.org === target && ["committed", "deployed", "defaulted"].includes(item.status)) ? Math.min(surplus(state2), illustrativeTerms.principal) : 0 : allocationLimit(state2, target, values.concentration, values.tenor);
      if (illustrative) assert(values.amount === illustrativeTerms.principal, "This fixture requires full illustrative principal");
      assert(values.consent && Number.isSafeInteger(values.amount) && values.amount > 0 && values.amount <= limit, "Commitment exceeds matching limits or consent is missing");
      loan = {
        id: request,
        org: target,
        provider: state2.org,
        status: "committed",
        due: date(60, state2.day),
        history: [],
        ...illustrative ? { ...illustrativeTerms, interest: illustrativeTerms.providerInterest } : quote(values.amount, 600)
      };
      next.loans.push(loan);
      previous = "preview";
      break;
    }
    case "reset":
      assert(state2.role === "Admin" && values.consent, "Admin confirmation required");
      return seed();
    default:
      throw Error("Unknown action");
  }
  if (loan) {
    after = loan.status;
    loan.history.push({ action, date: state2.day, status: after });
  }
  next.audit.push({
    org: action === "organization" ? next.org : state2.org,
    actor: state2.role,
    time,
    action,
    request,
    previous: previous ?? null,
    after: after ?? null,
    loan: loan?.id ?? agreement?.loanId ?? null,
    agreement: agreement?.id ?? null
  });
  return next;
}
function allocationLimit(state2, target, concentration, tenor) {
  if (state2.org < 2 || ![0, 1].includes(target) || tenor < 60 || !Number.isFinite(concentration) || concentration <= 0 || concentration > 100) return 0;
  const commitments = state2.loans.filter((item) => item.status === "committed" && item.org === target);
  const capacity = Math.max(0, reserve(state2, target) - minimum(state2, target));
  const committed = commitments.reduce((total, item) => total + item.principal, 0);
  const own = commitments.filter((item) => item.provider === state2.org).reduce((total, item) => total + item.principal, 0);
  return Math.max(0, Math.min(surplus(state2), capacity - committed, Math.floor(capacity * concentration / 100) - own));
}

// strategy.mjs
var strategySections = [
  ["The liquidity problem", "Profitable businesses can face short-term liquidity pressure when customer collections arrive after payroll and supplier payments. Other companies may hold cash above operating reserves. Those are distinct treasury needs. Cash above reserve alone does not establish capacity to lend."],
  ["How the concept connects to DualEntry", 'DualEntry\u2019s stated ambition is to build the OS for finance. DualBridge explores how finance teams could act on the records their ERP already manages: spot cash pressure, compare ways to close a gap, and connect eligible businesses that need capital with businesses that have liquidity to spare. Finance teams and authorized partners would still make financing decisions. <a href="https://www.dualentry.com/careers">See DualEntry\u2019s stated mission</a>.'],
  ["Product and two-sided network", "Cash intelligence flags a reserve breach, shows the records driving it and helps the treasury team consider collections, supplier timing or simulated partner offers. A future opt-in network could match eligible demand to genuinely deployable surplus subject to tenor, concentration and liquidity controls. A matched transaction would preserve a shared agreement and separate accounting evidence for each party."],
  ["Market evidence", '<a href="https://www.fedsmallbusiness.org/2026-report-on-employer-firms">Federal Reserve Small Business Credit Survey: 2026 Report on Employer Firms</a> provides evidence for investigating small-business financing needs. <a href="https://stripe.com/capital">Stripe Capital</a> illustrates an existing embedded financing category. Marketplace adoption and economics remain hypotheses.'],
  ["ERP acquisition and expansion", "Acquire ERP customers with an integrated treasury value proposition. Activate cash intelligence after onboarding, then offer eligible financing or voluntary surplus participation. Repeat treasury workflows could improve retention and adoption across entities and teams. Buying the ERP carries no funding guarantee."],
  ["Revenue and subscription credits", "ERP subscriptions are the foundation. Eligible partner or network service fees could be incremental. An agreed share of positive settled contribution could finance capped provider subscription credits. Assess conflicts and fairness so credits do not induce unnecessary borrowing or lending."],
  ["Risk controls", "Use a partner-led path by default, independ\xADent underwriting, versioned consent, reserve stress tests, concentration and tenor limits, and clear default and servicing responsibilities. Keep the network simulated pending legal, compliance, security and partner review. Principal may be lost and committed cash may be inaccessible."],
  ["How to measure the hypothesis", "North star: opted-in businesses resolving verified gaps without another reserve breach within a defined monitoring period. Establish a baseline before setting targets. Track qualified ERP demo conversion and acquisition cost, feature and entity adoption, cohort retention, forecast error, lead time, time to funds, match fill and concentration, settled fees and costs, credits, and margin after credits. Monitor defaults, reserve breaches, complaints, opt-outs, data quality and unauthorized approvals."]
];
var roadmap = [
  ["Days 1\u201315", "Interview 10\u201315 CFOs and controllers, assess data coverage and meet legal, risk and financing partners. Deliver a problem baseline and pilot eligibility proposal."],
  ["Days 16\u201330", "Build and test forecasting, sandbox offers, explanations and permissions. Identify 3\u20135 design partners and define responsibilities. Deliver a prototype and partner feasibility decision."],
  ["Days 31\u201345", "Conduct a controlled sandbox pilot. Measure forecast accuracy, alert usefulness and offer intent and completion. Stress-test repayment, reserves and consent versioning."],
  ["Days 46\u201360", "Iterate, test ERP sales messaging, model fee and credit economics and review security and compliance. Decide whether a separately approved regulated partner pilot is warranted."]
];

// strategy-interactive.mjs
var money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
var usd = (cents2) => money.format(cents2 / 100);
var flow = [
  ["Capital provider", "Opt in to deploy eligible surplus", "ERP cash forecasts, reserve checks and concentration limits help a treasurer decide how much could be deployed. Principal can be lost."],
  ["DualBridge", "Coordinate the transaction", "Match compatible requirements, support authorized financial assessment, record approvals and agreement versions, monitor repayment and reconcile the ledgers. Production financing would require appropriately authorized partners."],
  ["Working-capital borrower", "Cover a short-term cash gap", "A forecast can surface a gap before payroll or supplier payments. An eligible borrower could compare financing with collecting receivables sooner or negotiating payment timing."]
];
var flywheel = [
  ["ERP adoption", "Lead with a more complete ERP proposition. Access to financing would depend on eligibility, independent review and consent."],
  ["Opt-in participation", "As customers onboard, eligible firms may choose to share authorized cash intelligence or participate as borrowers or capital providers."],
  ["Capital matching", "A deeper pool of eligible participants could improve match rates across amount, term and risk constraints."],
  ["Transaction revenue", "Settled transactions could generate facilitation or servicing revenue. Partner, operating and risk costs determine contribution."],
  ["Subscription credits", "Part of positive eligible contribution could lower a participating provider\u2019s effective ERP bill, subject to invoice caps and conflict controls."],
  ["Retention and expansion", "Repeat treasury use and adoption across more finance teams could help retain and expand ERP accounts, supporting the next acquisition cycle."]
];
var inputs = [
  ["principal", "Financing amount (USD)", 5e5, 1e8, 1],
  ["borrower", "Borrower term charge (%)", 1.5, 100, 0.01],
  ["provider", "Provider term interest (%)", 1, 100, 0.01],
  ["cost", "Operating and modeled risk costs (USD)", 1200, 1e8, 0.01],
  ["share", "Positive contribution allocated to credits (%)", 50, 100, 0.01],
  ["invoice", "ERP invoice amount (USD)", 1e3, 1e8, 0.01]
];
var results = [
  ["borrowerCost", "Borrower financing cost"],
  ["providerInterest", "Provider gross interest"],
  ["fee", "Platform gross fee"],
  ["margin", "Modeled contribution before credit"],
  ["credit", "Potential ERP credit"],
  ["net", "Effective ERP cost"],
  ["remaining", "Modeled contribution after credit"]
];
function previewEconomics({ principal, borrower, provider, cost, share, invoice }) {
  const amount = Math.round(principal * 100);
  const borrowerCost = termCost(amount, Math.round(borrower * 100));
  const providerInterest = termCost(amount, Math.round(provider * 100));
  const fee = borrowerCost - providerInterest;
  const charge = Math.round(invoice * 100);
  const margin = contribution({ grossFee: fee, serviceCost: Math.round(cost * 100), modeledRiskCost: 0, realizedLoss: 0 });
  const pool = Number(BigInt(Math.max(0, margin)) * BigInt(Math.round(share * 100)) / 10000n);
  const credit = Math.min(charge, pool);
  return {
    borrowerCost,
    providerInterest,
    fee,
    margin,
    credit,
    net: charge - credit,
    remaining: margin - credit,
    providerShare: borrowerCost ? providerInterest / borrowerCost : 0,
    savings: charge ? credit / charge : 0
  };
}
var defaults = Object.fromEntries(inputs.map(([field, , value]) => [field, value]));
function strategyInteractive() {
  const initial = previewEconomics(defaults);
  return `<section class="strategy-feature" aria-labelledby="capital-network-heading">
    <div class="eyebrow">The product</div><h2 id="capital-network-heading">A capital network that strengthens the ERP</h2>
    <p>DualBridge explores how DualEntry could help eligible businesses manage working capital and generate additional transaction revenue within the ERP.</p>
    <div class="capital-flow">${flow.map(([title, label, body], index) => `<details ${index === 1 ? "open" : ""}>
      <summary><strong>${title}</strong><span>${label}</span></summary><p>${body}</p></details>`).join("")}</div>
    <details class="strategy-detail"><summary>What the intermediary would manage</summary>
      <p>Capital matching, financial assessment using authorized data, agreement review and signature evidence, transaction tracking, risk monitoring, ledger reconciliation and dispute records. Documented obligations do not remove default risk.</p>
    </details>
  </section>
  <section class="strategy-feature" aria-labelledby="simulator-heading">
    <div class="eyebrow">Illustrative 60-day transaction</div><h2 id="simulator-heading">From transaction revenue to an ERP credit</h2>
    <p>Change the inputs to see how a settled transaction could affect the effective ERP invoice.</p>
    <div class="credit-simulator">
      <form data-public-simulator aria-describedby="simulator-caveat">
        ${inputs.map(([field, label, value, max, step]) => `<label>${label}<input required type="number" min="0" max="${max}" step="${step}" name="${field}" value="${value}"></label>`).join("")}
        <button type="reset">Reset example</button>
      </form>
      <div class="simulator-results" aria-live="polite">
        <div class="result-highlight"><span>Effective ERP cost</span><strong data-result="net">${usd(initial.net)}</strong>
          <span data-result="savings">65% reduction on the illustrative invoice</span></div>
        <dl>${results.filter(([field]) => field !== "net").map(([field, label]) => `<div><dt>${label}</dt><dd data-result="${field}">${usd(initial[field])}</dd></div>`).join("")}</dl>
        <meter min="0" max="1" value="${initial.providerShare}" aria-label="Provider share of borrower financing cost"></meter>
        <p data-result="split">Provider 66.7% \xB7 Platform 33.3% of borrower financing cost</p>
        <p data-simulator-error role="status"></p>
      </div>
    </div>
    <p id="simulator-caveat">Percentages apply to the term. Figures are simulated and assume successful settlement. Returns are not guaranteed. Credits are capped at the invoice and depend on positive modeled contribution.</p>
    <details class="strategy-detail"><summary>How this differs from a gross revenue estimate</summary>
      <p>At $1 million in hypothetical annual volume and a 0.5% fee, gross revenue would be $5,000. A 30% gross allocation would be $1,500 before costs. That figure is an illustrative upper estimate, and actual credits would depend on positive eligible contribution after costs and losses.</p>
    </details>
  </section>
  <section class="strategy-feature" aria-labelledby="flywheel-heading">
    <div class="eyebrow">Growth hypothesis</div><h2 id="flywheel-heading">How the network could compound ERP value</h2>
    <div class="flywheel">${flywheel.map(([title], index) => `<button type="button" data-flywheel="${index}" aria-pressed="${index === 0}">
      <span>${String(index + 1).padStart(2, "0")}</span>${title}</button>`).join("")}</div>
    <div class="flywheel-detail" aria-live="polite"><strong data-flywheel-title>${flywheel[0][0]}</strong><p data-flywheel-body>${flywheel[0][1]}</p></div>
  </section>`;
}
function updatePublicSimulator(form2) {
  const values = Object.fromEntries([...new FormData(form2)].map(([field, value]) => [field, Number(value)]));
  const output = form2.nextElementSibling;
  const error = output.querySelector("[data-simulator-error]");
  const invalid = form2.querySelector(":invalid") || values.provider > values.borrower;
  error.textContent = invalid ? "Enter valid amounts. Provider interest cannot exceed the borrower\u2019s charge." : "";
  const result = invalid ? null : previewEconomics(values);
  for (const [field] of results) output.querySelector('[data-result="' + field + '"]').textContent = result ? usd(result[field]) : "\u2014";
  output.querySelector("meter").value = result?.providerShare ?? 0;
  output.querySelector('[data-result="savings"]').textContent = result ? (result.savings * 100).toFixed(1).replace(/\.0$/, "") + "% reduction on the illustrative invoice" : "";
  output.querySelector('[data-result="split"]').textContent = result && result.borrowerCost ? `Provider ${(result.providerShare * 100).toFixed(1)}% \xB7 Platform ${((1 - result.providerShare) * 100).toFixed(1)}% of borrower financing cost` : "";
}
function selectFlywheel(button2) {
  const group = button2.closest(".strategy-feature");
  const [title, body] = flywheel[Number(button2.dataset.flywheel)];
  for (const item of group.querySelectorAll("[data-flywheel]")) item.setAttribute("aria-pressed", String(item === button2));
  group.querySelector("[data-flywheel-title]").textContent = title;
  group.querySelector("[data-flywheel-body]").textContent = body;
}

// app.mjs
var root = document.querySelector("#root");
var key = "dualbridge-v2";
var disclaimer = "Independent concept demo \u2014 not affiliated with DualEntry. All values and financing offers are simulated.";
var brand = '<span class="brand-context">Independent product concept</span><span>DualBridge</span>';
var money2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
var usd2 = (value) => money2.format(value / 100);
var escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
var nav = { "/app": "Overview", "/app/forecast": "Cash intelligence", "/app/receivables": "Receivables & Payables", "/app/capital": "Capital Hub", "/app/loans": "Loan servicing", "/app/agreements": "Agreements", "/app/subscription": "Subscription", "/app/network-economics": "Network economics", "/app/ledger": "Ledger", "/app/audit": "Audit", "/app/settings": "Settings" };
var state = seed();
try {
  const raw = localStorage.getItem(key) ?? localStorage.getItem("capitalbridge-v1");
  if (raw) {
    const restored = JSON.parse(raw);
    if (restored.version === 1) {
      Object.assign(restored, { version: 2, agreements: [], economics: [], credits: [], platformJournals: [] });
    }
    if (restored.version === 2 && companies[restored.org] && Object.keys(state).every((field) => typeof restored[field] === typeof state[field] && (!Array.isArray(state[field]) || Array.isArray(restored[field])))) {
      forecast(restored);
      restored.journals.forEach((entry) => entry.lines.forEach((line2) => Number(line2.debit)));
      state = restored;
    }
  }
} catch {
  state = seed();
}
var tab = "Borrow";
var direction = "AR";
var weekIndex = 4;
var review = 0;
var quoteExpiry = "";
var filter = "All";
var search = "";
var sort = "Due date";
var match = { target: 0, amount: 12e4, tenor: 60, concentration: 50 };
var preview = false;
var journalDetail = "";
var mode = "Partner financing";
var agreementFilter = "All";
var exportRows = [];
var base = new URL(".", import.meta.url).pathname.replace(/\/$/, "");
var path = () => {
  const route = location.pathname.slice(base.length).replace(/\/index\.html$/, "").replace(/\/$/, "") || "/";
  const reference = new URLSearchParams(location.search).get("ref") ?? new URLSearchParams(location.search).get("loan");
  return ["/app/loans", "/app/agreements"].includes(route) && reference ? route + "/" + reference : route;
};
var destination = (url) => {
  if (!base) return url;
  const [pathname, query] = url.split("?");
  const detail = pathname.match(/^(\/app\/(?:loans|agreements))\/([\w-]+)$/);
  return detail ? base + detail[1] + "/index.html?ref=" + encodeURIComponent(detail[2]) : base + (pathname === "/" ? "" : pathname) + "/index.html" + (query ? "?" + query : "");
};
var link = (url, title, style = "") => `<a class="${style}" href="${destination(url)}">${title}</a>`;
var button = (action, title, value = "") => `<button type="button" data-action="${action}" data-value="${escape(value)}">${title}</button>`;
var select = (field, label, options2, value) => `<label>${label}<select name="${field}">${options2.map(([id, title]) => `<option value="${id}" ${String(id) === String(value) ? "selected" : ""}>${title}</option>`).join("")}</select></label>`;
var options = (values) => values.map((value) => [value, value]);
var table = (head, rows) => rows.length ? `<div class="scroll" tabindex="0" aria-label="Scrollable data table"><table><thead><tr>${head.map((value) => `<th scope="col">${value}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((value) => `<td>${value}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : '<p class="empty">No records to display.</p>';
var panel = (title, body) => `<section class="panel"><h2>${title}</h2>${body}</section>`;
var heading = (label, title, description) => `<div class="page-head"><div class="eyebrow">${label}</div><h1>${title}</h1><p>${description}</p></div>`;
var hints = {
  "Available cash": "Opening cash plus posted financing movements. Projected invoice receipts and bills are included in the forecast.",
  "30-day net movement": "Change in projected cash over 30 days. The final partial week is prorated.",
  "Minimum projected cash": "The lowest of opening cash and the 13 weekly closing balances.",
  "Financing outstanding": "Principal still outstanding on funded borrower loans.",
  "Operating reserve": "The liquidity floor you want to preserve. Update it in Cash intelligence or Settings.",
  "Projected reserve gap": "The amount needed to bring the forecast minimum up to the reserve, before any new fees or repayments.",
  "Suggested principal": "Illustrative principal equal to the reserve gap. Check the effect of repayment before requesting funding.",
  "Theoretical surplus": "Base forecast capacity above reserve before the downside stress test and outstanding commitments.",
  "Stress-tested deployable surplus": "The lower of the selected and downside forecasts, minus reserves and unreflected commitments.",
  "Credit applied": "Credit posted to this ERP invoice after an eligible simulated settlement. It cannot exceed the invoice charge.",
  "Net invoice": "The ERP base invoice less settled credits applied to the account.",
  "Cash forecast": "Each point is a weekly closing cash balance. The dashed comparison excludes financing. The amber line marks the operating reserve.",
  "Expected dates": "Expected dates determine when open invoices and bills appear in the forecast. Due dates remain the contractual reference.",
  "Annual rate": "Partner quotes use simple annual interest on a 365-day basis. A 60-day term charge applies only to that term.",
  "Concentration limit": "The maximum share of an opportunity one provider can commit. Stressed cash capacity and unallocated demand can reduce the final amount further.",
  "Agreement evidence": "Each party must approve the same current version. Revising terms invalidates prior approvals for funding. A snapshot hash checks consistency.",
  "Repayment": "Simulated repayment is available at or after maturity when the borrower has enough cash. Settlement posts the related accounting entries."
};
var hint = (label) => `<button type="button" class="hint-trigger" data-action="hint" data-value="${escape(label)}"
  aria-label="Help: ${escape(label)}" aria-haspopup="dialog" title="${escape(hints[label])}">?</button>`;
var hintRow = (label) => `<div class="hint-row">${label} ${hint(label)}</div>`;
var kpis = (items) => `<div class="kpis">${items.map(([label, value]) => `<div class="panel metric"><div class="metric-label"><span>${label}</span>${hints[label] ? hint(label) : ""}</div><strong>${value}</strong></div>`).join("")}</div>`;
var tabs = (action, items, current) => `<div class="tabs">${items.map((item) => `<button type="button" aria-pressed="${item === current}" data-action="${action}" data-value="${item}">${item}</button>`).join("")}</div>`;
var loans = () => state.loans.filter((item) => item.org === state.org && item.provider === void 0);
var notice = (title, body) => `<div class="notice"><strong>${title}</strong><p>${body}</p></div>`;
var input = (name, label, value, type = "number", extra = "") => `<label>${label}<input name="${name}" type="${type}" value="${escape(value)}" ${extra}></label>`;
var consent = (label) => `<label class="check"><input type="checkbox" name="consent" required> ${label}</label>`;
var hidden = (name, value) => `<input type="hidden" name="${name}" value="${escape(value)}">`;
var form = (action, body, label) => `<form data-form="${action}">${body}<button class="primary">${label}</button></form>`;
function chart() {
  const weeks = forecast(state), baseline = forecast(state, state.org, state.scenario, false);
  const threshold = reserve(state);
  const vals = [threshold, ...weeks.map((week) => week.balance), ...baseline.map((week) => week.balance)];
  const low = Math.min(...vals), high = Math.max(...vals);
  const y = (value) => 180 - (value - low) / (high - low || 1) * 146;
  const points = (series) => series.map((week, index) => `${65 + index * 55},${y(week.balance)}`).join(" ");
  const trough = weeks.reduce((best, week, index) => week.balance < weeks[best].balance ? index : best, 0);
  return `${hintRow("Cash forecast")}<div class="legend"><span>\u25CF Projected cash</span><span>\u2504 Without financing</span><span>\u2504 Reserve floor</span></div>
    <svg class="chart" viewBox="0 0 765 220" role="img" aria-label="13-week cash forecast with reserve line. Numeric values are available below.">
    ${[0, 1, 2, 3].map((step) => {
    const value = low + (high - low) * step / 3;
    return `<line x1="65" x2="725" y1="${y(value)}" y2="${y(value)}" stroke="#e2e8f0"/><text x="58" y="${y(value) + 4}" text-anchor="end">$${Math.round(value / 1e5)}k</text>`;
  }).join("")}
    <line x1="65" x2="725" y1="${y(threshold)}" y2="${y(threshold)}" stroke="#a15c00" stroke-dasharray="5 5"/>
    <polyline points="${points(baseline)}" stroke="#334155" stroke-dasharray="6 4" stroke-width="2" fill="none"/>
    <polyline points="${points(weeks)}" stroke="var(--primary)" stroke-width="3" fill="none"/>
    ${weeks[trough].balance < threshold ? `<circle cx="${65 + trough * 55}" cy="${y(weeks[trough].balance)}" r="6" fill="#fff" stroke="#a15c00" stroke-width="3"/>` : ""}
    ${weeks.map((_, index) => `<text x="${65 + index * 55}" y="208" text-anchor="middle">W${index + 1}</text>`).join("")}</svg>
    <details><summary>Forecast chart data</summary>${table(["Week", "Projected", "Without financing", "Reserve"], weeks.map((week, index) => [week.first, usd2(week.balance), usd2(baseline[index].balance), usd2(threshold)]))}</details>`;
}
function overview() {
  const weeks = forecast(state), trough = weeks.reduce((best, week) => week.balance < best.balance ? week : best);
  const gapAmount = gap(state);
  const upcoming = state.invoices.filter((item) => item.org === state.org && item.direction === "AR" && item.expected > trough.last).slice(0, 2).map((item) => escape(item.id)).join(" and ");
  return heading("Treasury workspace", "Overview", companies[state.org].name + " \xB7 Simulated liquidity position") + kpis([
    ["Available cash", usd2(cash(state))],
    ["30-day net movement", usd2(weeks[3].balance + Math.round((weeks[4].balance - weeks[4].opening) * 2 / 7) - weeks[0].opening)],
    ["Minimum projected cash", usd2(minimum(state))],
    ["Financing outstanding", usd2(loans().filter((loan) => loan.status === "funded").reduce((sum, loan) => sum + loan.principal, 0))]
  ]) + `<div class="split">${panel("13-week cash outlook", chart())}${panel(
    "Simulated treasury insight",
    gapAmount ? notice("Projected liquidity gap \xB7 " + usd2(gapAmount), `Week of ${trough.first}. Suppliers ${usd2(trough.suppliers)} and payroll ${usd2(trough.payroll)} contribute to the trough.${upcoming ? " Later receipts include " + upcoming + "." : ""}`) + "<p>Confidence: directional. Review collections and supplier timing before financing.</p>" + link("/app/capital", "Review funding", "primary") : notice("Deployable surplus \xB7 " + usd2(surplus(state)), "Stress-tested against the downside forecast and reserve. Review upcoming obligations before committing.") + link("/app/capital", "Review capital options", "primary")
  )}</div>` + panel("Recent activity", activity(state.audit.filter((event) => event.org === state.org).slice(-5).reverse()));
}
function forecastPage() {
  const weeks = forecast(state), week = weeks[weekIndex];
  return heading("Treasury workspace", "Cash intelligence", "Forecast refreshed from the demo fixture dated " + start + ".") + panel("Forecast assumptions", `<div class="toolbar">${select("scenario", "Scenario", options(["base", "downside", "upside"]), state.scenario)}
    ${form("reserve", input("value", "Reserve floor (USD)", reserve(state) / 100, "number", 'min="0" step=".01" required'), "Save reserve")}</div>
    <p>Downside reduces receipts by 5%. Upside increases them by 5%. Supplier bills, payroll and other costs stay fixed. Receivables may arrive late or go unpaid.</p>`) + panel("Projected cash", chart() + (gap(state) ? notice("Reserve breach", usd2(gap(state)) + " below the reserve at the forecast minimum.") : "") + link("/app/capital", "Review funding", "primary")) + panel("Weekly cash bridge", table(
    ["Week", "Opening", "Collections", "Suppliers", "Payroll", "Other", "Financing / actual settlement", "Scheduled repayment", "Ending"],
    weeks.map((item, index) => [button("week", item.first, index), ...["opening", "receipts", "suppliers", "payroll", "other", "financing", "repayment", "balance"].map((field) => usd2(item[field]))])
  )) + panel("Drivers \xB7 " + week.first, table(["Reference", "Counterparty", "Type", "Expected date", "Face amount"], week.records.map((item) => [item.id, item.counterparty, item.direction, item.expected, usd2(item.amount)])));
}
function receivables() {
  const status = (item) => item.paid ? "Paid" : item.due < state.day ? "Overdue" : "Upcoming";
  const related = new URLSearchParams(location.search).get("invoice");
  const records = state.invoices.filter((item) => item.org === state.org && item.direction === direction && (!related || item.id === related) && (filter === "All" || status(item) === filter) && (item.id + " " + item.counterparty).toLowerCase().includes(search.toLowerCase())).sort((left, right) => sort === "Amount" ? right.amount - left.amount : left.due.localeCompare(right.due));
  exportRows = [
    ["Reference", "Organization", "Counterparty", "Amount USD", "Due date", "Expected date", "Status"],
    ...records.map((item) => [item.id, companies[state.org].name, item.counterparty, item.amount / 100, item.due, item.expected, status(item)])
  ];
  return heading("Accounting", "Receivables & Payables", "Update expected dates to reflect collection and payment timing.") + panel("Open subledger", hintRow("Expected dates") + (related ? link("/app/receivables", "Show all records") : "") + tabs("direction", ["AR", "AP"], direction) + `<div class="toolbar">${form("search", input("value", "Search", search, "search"), "Apply")}
    ${select("filter", "Status", options(["All", "Overdue", "Upcoming", "Paid"]), filter)}
    ${select("sort", "Sort by", options(["Due date", "Amount"]), sort)}${button("export", "Export CSV")}</div>` + table(exportRows[0], records.map((item) => [
    item.id,
    companies[state.org].name,
    item.counterparty,
    usd2(item.amount),
    item.due,
    item.paid ? item.expected : `<input aria-label="Expected date for ${item.id}" type="date" name="invoice" data-id="${item.id}" value="${item.expected}">`,
    status(item)
  ])));
}
function capital() {
  let content = "";
  if (tab === "Borrow") {
    const amount = gap(state);
    const active = loans().find((loan) => ["requested", "approved", "accepted", "agreement_draft", "agreement_signed", "funded", "defaulted"].includes(loan.status));
    const terms = [600, 900].map((rate) => quote(amount, rate));
    const reviewed = terms.find((item) => item.rate === review);
    const due = date(60, state.day);
    const withOffer = reviewed ? forecast({
      ...state,
      journals: [...state.journals, { org: state.org, date: state.day, lines: [{ account: "Cash", debit: amount, credit: 0 }] }],
      loans: [...state.loans, { org: state.org, due, total: reviewed.total, status: "funded" }]
    }) : [];
    const repaymentWeek = withOffer.find((item) => item.first <= due && item.last >= due);
    const repaymentRisk = repaymentWeek ? reserve(state) - repaymentWeek.balance : 0;
    content = kpis([["Projected reserve gap", usd2(amount)], ["Suggested principal", usd2(amount)], ["Operating reserve", usd2(reserve(state))]]) + (active ? notice("Active request", link("/app/loans/" + active.id, "Open loan") + " \xB7 " + active.status) : "") + panel("Simulated partner offers", hintRow("Annual rate") + (amount ? table(
      ["Lender type", "Annual rate", "Term", "Net proceeds", "Fee", "Interest", "Repayment", "Expires", "Eligibility"],
      terms.map((item) => [
        "Working capital partner",
        item.rate / 100 + "%",
        item.days + " days",
        usd2(item.principal),
        usd2(item.fee),
        usd2(item.interest),
        usd2(item.total),
        date(7, state.day),
        active ? "Active request exists" : button("review", "Review offer", item.rate)
      ])
    ) : "<p>No financing suggested at the current reserve and forecast.</p>")) + "<p>Purpose: cover operating expenses. Eligibility requires a projected reserve gap and no active request. Review collections, supplier payment timing and discretionary expenses before borrowing.</p>" + (review && amount && !active ? panel("Review disclosures", notice(
      repaymentRisk > 0 ? "Projected reserve breach at repayment" : "Repayment impact",
      (repaymentWeek ? `If funded today, the ${due} repayment leaves ${usd2(repaymentWeek.balance)} at the end of its forecast week.` : `The ${due} repayment falls beyond the forecast horizon.`) + " Pricing and decisions are simulated."
    ) + form("request", `<p>Principal ${usd2(amount)} \xB7 ${review / 100}% simple annual rate \xB7 Total ${usd2(quote(amount, review).total)}</p>` + consent("I consent to request this simulated offer."), "Request offer")) : "");
  } else if (tab === "Deploy surplus") {
    const limit = allocationLimit(state, match.target, match.concentration, match.tenor);
    const requested = Math.round(match.amount * 100);
    const slice = Math.min(limit, requested);
    const alternate = match.target === 0 ? 1 : 0;
    const alternativeSlice = Math.max(0, Math.min(
      requested - slice,
      surplus(state) - slice,
      allocationLimit(state, alternate, match.concentration, match.tenor)
    ));
    const risk = (target) => minimum(state, target) < 0 ? "Higher liquidity risk: projected cash turns negative." : minimum(state, target) < reserve(state, target) ? "Reserve pressure: projected cash falls below policy floor." : "No projected reserve breach under this scenario.";
    content = kpis([["Theoretical surplus", usd2(Math.max(0, minimum(state) - reserve(state)))], ["Stress-tested deployable surplus", usd2(surplus(state))], ["Operating reserve", usd2(reserve(state))]]) + panel("Anonymized opportunities", hintRow("Concentration limit") + table(["Opportunity", "Term", "Risk flags"], [
      ["Operating company A", "60 days", risk(0)],
      ["Operating company B", "60 days", risk(1)]
    ]) + form("preview", `<div class="toolbar">${select("target", "Opportunity", [[0, "Operating company A"], [1, "Operating company B"]], match.target)}
        ${input("amount", "Amount (USD)", match.amount, "number", 'min=".01" step=".01" required')}
        ${input("tenor", "Maximum tenor (days)", match.tenor, "number", 'min="1" required')}
        ${input("concentration", "Maximum share of opportunity (%)", match.concentration, "number", 'min="1" max="100" required')}</div>`, "Preview allocation")) + (preview ? panel("Allocation preview", `<p>Requested ${usd2(requested)} \xB7 Eligible slice ${usd2(slice)} \xB7 Policy limit ${usd2(limit)}.</p>
      <p>Potential allocation across both opportunities. The commitment applies to the selected opportunity.</p>` + table(["Allocation", "Amount"], [
      ["Selected opportunity", usd2(slice)],
      ["Alternate opportunity", usd2(alternativeSlice)],
      ["Unallocated", usd2(requested - slice - alternativeSlice)]
    ]) + (limit > 0 ? form("commit", consent("I opt in and understand capital may be lost and liquidity can change."), "Commit simulated allocation") : "<p>No capacity under these preferences.</p>")) : "");
  } else {
    const entries = state.loans.filter((item) => item.provider === state.org);
    const sum = (statuses, field) => entries.filter((item) => statuses.includes(item.status)).reduce((total, item) => total + item[field], 0);
    content = kpis([
      ["Principal deployed", usd2(sum(["deployed", "settled"], "principal"))],
      ["Outstanding principal", usd2(sum(["deployed"], "principal"))],
      ["Reserved commitments", usd2(sum(["committed"], "principal"))],
      ["Realized interest", usd2(sum(["settled"], "interest"))]
    ]) + panel("Provider portfolio", table(
      ["Opportunity", "Principal", "Expected interest", "Realized interest", "Maturity", "Default scenario", "Status"],
      entries.map((item) => [
        item.illustrative ? "Illustrative economics fixture" : "Operating company " + (item.org === 0 ? "A" : "B"),
        usd2(item.principal),
        usd2(["committed", "deployed"].includes(item.status) ? item.interest : 0),
        usd2(item.status === "settled" ? item.interest : 0),
        item.due,
        item.status === "defaulted" ? "Simulated principal loss " + usd2(item.loss) : item.status === "deployed" ? "Loss possible. Cash cannot be accessed before settlement." : "\u2014",
        item.status
      ])
    ));
  }
  const fixture = mode === "Future network simulation" && [illustrativeBorrower, illustrativeProvider].includes(state.org);
  if (fixture && tab !== "Portfolio") {
    const existing = loans().find((loan) => loan.illustrative && !["declined", "canceled", "repaid"].includes(loan.status));
    const provider = state.org === illustrativeProvider;
    const committed = state.loans.some((item) => item.provider === state.org && item.illustrative && ["committed", "deployed", "defaulted"].includes(item.status));
    content = panel(
      "Illustrative $500,000 network transaction",
      kpis([
        ["Principal and gross proceeds", usd2(illustrativeTerms.principal)],
        ["Borrower bullet repayment", usd2(illustrativeTerms.total)],
        ["Provider receipt at settlement", usd2(505e5)],
        ["Platform fee at settlement", usd2(25e4)]
      ]) + "<p>60-day term. Borrower charge 1.5% (9.125% simple annualized), provider interest 1.0% (6.083%), platform fee 0.5% (3.042%). Annualized figures are not APR. No upfront fee.</p>" + notice("Downside default", "Up to $500,000 of principal could be lost. Committed cash may be unavailable. Default earns no billing credit.") + (provider ? committed ? link("/app/agreements", "Review agreements", "primary") : form("commit-illustrative", consent("I opt in to the illustrative principal commitment and understand possible loss."), "Commit illustrative $500,000") : existing ? link("/app/loans/" + existing.id, "Open illustrative loan", "primary") : form("request-illustrative", consent("I consent to request this illustrative network transaction."), "Request illustrative offer"))
    );
  }
  const showContent = mode === "Future network simulation" || tab !== "Deploy surplus";
  return heading("Treasury workspace", "Capital Hub", "Compare simulated financing or preview a surplus commitment.") + tabs("mode", ["Partner financing", "Future network simulation"], mode) + (mode === "Future network simulation" ? notice("Future network simulation", "Participation is optional. No live application, payment or promised return. Select an Illustrative company for the separate economics fixture.") : "<p>Partner financing is the default origination path.</p>") + tabs("tab", ["Borrow", "Deploy surplus", "Portfolio"], tab) + (showContent ? content : notice("Surplus participation", "Switch to Future network simulation to preview provider allocations.") + button("mode", "Open future network simulation", "Future network simulation"));
}
function servicing(id) {
  if (!id) return heading("Treasury workspace", "Loan servicing", "Track requests, funding and repayments.") + panel("Financing activity", table(["Reference", "Principal", "Status", "Maturity"], loans().map((loan2) => [
    link("/app/loans/" + loan2.id, loan2.id.slice(0, 8)),
    usd2(loan2.principal),
    loan2.status,
    loan2.due ?? "Pending funding"
  ])) + link("/app/capital", "Open Capital Hub", "primary"));
  const loan = loans().find((item) => item.id === id);
  if (!loan) return panel("Loan unavailable", link("/app/loans", "Back to servicing"));
  const actions = { requested: [["approve", "Simulate approval"], ["decline", "Simulate rejection"]], approved: [["accept", "Accept offer"]] };
  const available = [...actions[loan.status] ?? []];
  const agreement = currentAgreement(state, loan.id);
  const committed = state.loans.filter((item) => item.org === state.org && item.status === "committed").reduce((sum, item) => sum + item.principal, 0);
  const networkReady = (loan.rate === 600 || loan.illustrative) && committed === loan.principal;
  if (loan.status === "agreement_signed" && agreement) available.push(readTerms(agreement).mode === "partner" ? ["fund", "Simulate funding"] : ["fund-network", "Simulate network funding"]);
  const settlement = loan.status === "funded" && state.day >= loan.due && cash(state) >= loan.total;
  const related = state.invoices.find((item) => item.org === state.org && item.direction === "AR" && !item.paid && item.expected >= date(28));
  return heading("Loan servicing", "Loan " + loan.id.slice(0, 8), "Borrower " + String(state.org + 1) + " \xB7 Simulated working capital partner \xB7 " + loan.status) + kpis([["Principal", usd2(loan.principal)], ["Upfront fee", usd2(loan.fee)], ["Interest", usd2(loan.interest)], ["Total repayment", usd2(loan.total)]]) + panel("Repayment schedule", hintRow("Repayment") + table(["Due", "Principal", "Interest", "Total", "Status"], [[loan.due ?? "60 days after funding", usd2(loan.principal), usd2(loan.interest), usd2(loan.total), loan.status === "repaid" ? "Settled" : loan.status]]) + (loan.status === "funded" ? notice("Settlement journal preview", `Debit Loan Payable ${usd2(loan.principal)} and Interest Expense ${usd2(loan.interest)}. Credit Cash ${usd2(loan.total)}.`) + (settlement ? form("repay", `<input type="hidden" name="id" value="${loan.id}">` + consent("Confirm simulated settlement."), "Simulate repayment") : "<p>" + (state.day < loan.due ? "Repayment opens at maturity. Advance the simulated date in Settings." : "Insufficient cash to settle.") + "</p>") : "") + (loan.status === "repaid" ? notice("Settlement confirmed", "Borrower cash, principal and financing costs have been posted.") : "") + (loan.status === "funded" && state.day > loan.due ? notice("Overdue", "Payment is past the scheduled maturity.") + (agreement && readTerms(agreement).mode === "network" ? form("default", hidden("id", loan.id) + consent("Confirm simulated default and provider principal loss."), "Simulate default") : "") : "") + (loan.status === "defaulted" ? notice("Default simulated", "No repayment or subscription credit was posted. Provider principal is treated as lost in this scenario.") : "") + (loan.status === "accepted" ? panel(
    "Prepare agreement",
    (!loan.illustrative ? form("draft-agreement", hidden("id", loan.id) + hidden("mode", "partner"), "Draft partner agreement") : "") + (networkReady ? form("draft-agreement", hidden("id", loan.id) + hidden("mode", "network"), "Draft network agreement") : "<p>Network drafting requires commitments for the full principal.</p>")
  ) : "") + '<div class="toolbar">' + available.map(([action, label]) => button(action, label, loan.id)).join("") + (["requested", "approved", "accepted", "agreement_draft", "agreement_signed"].includes(loan.status) ? button("cancel", "Cancel request", loan.id) : "") + (agreement ? link("/app/agreements/" + agreement.id, "View agreement") : "") + link("/app/ledger", "View journals") + link("/app/audit?loan=" + encodeURIComponent(loan.id), "View audit") + (related ? link("/app/receivables?invoice=" + encodeURIComponent(related.id), "View invoice " + escape(related.id)) : "") + "</div>") + panel("Timeline", table(["Date", "Action", "State"], loan.history.map((event) => [event.date, event.action, event.status])));
}
function ledger() {
  const entries = state.journals.filter((item) => item.org === state.org);
  const balances = { "Cash": companies[state.org].cash, "Opening equity": -companies[state.org].cash };
  const rows = entries.flatMap((entry) => entry.lines.map((line2) => {
    balances[line2.account] = (balances[line2.account] ?? 0) + line2.debit - line2.credit;
    return [entry.date, entry.request, entry.action, line2.account, line2.debit, line2.credit, "Posted", entry.loan];
  }));
  exportRows = [
    ["Date", "Reference", "Type", "Account", "Debit USD", "Credit USD", "Status", "Loan"],
    ...rows.map((row) => row.map((value, index) => [4, 5].includes(index) ? value / 100 : value))
  ];
  const detail = entries.find((item) => item.request === journalDetail);
  return heading("Accounting", "Ledger", "Opening balances and balanced simulated financing journals.") + panel("Account balances", table(["Account", "Debit balance", "Credit balance"], Object.entries(balances).map(([account, value]) => [account, usd2(Math.max(0, value)), usd2(Math.max(0, -value))]))) + panel("Journal entries", button("export", "Export CSV") + table(exportRows[0].slice(0, 7), rows.map((row) => [
    row[0],
    button("journal", row[1].slice(0, 8), row[1]),
    row[2],
    row[3],
    usd2(row[4]),
    usd2(row[5]),
    row[6]
  ]))) + (detail ? panel("Journal detail", (loans().some((item) => item.id === detail.loan) ? link("/app/loans/" + detail.loan, "Open linked loan") : link("/app/capital", "Open provider portfolio")) + table(["Account", "Debit", "Credit"], detail.lines.map((line2) => [line2.account, usd2(line2.debit), usd2(line2.credit)])) + button("journal", "Close details")) : "");
}
var auditHead = ["Time", "Actor", "Action", "Prior state", "New state", "Request ID"];
var auditRow = (event) => [event.time, event.actor, event.action, event.previous ?? "", event.after ?? "", event.request];
var activity = (events) => table(auditHead, events.map((event) => auditRow(event).map(escape)));
function audit() {
  const loan = new URLSearchParams(location.search).get("loan");
  const events = state.audit.filter((item) => item.org === state.org && (!loan || item.loan === loan)).slice().reverse();
  exportRows = [auditHead, ...events.map(auditRow)];
  return heading("Accounting", "Audit history", "Review simulated actions for the selected company.") + panel(
    "Audit events",
    (loan ? link("/app/audit", "Show all events") + " " : "") + button("export", "Export CSV") + activity(events)
  );
}
function agreementsPage(id) {
  const visible = visibleAgreements(state);
  const agreement = visible.find((item) => item.id === id);
  if (id && !agreement) return panel("Agreement unavailable", link("/app/agreements", "Back to agreements"));
  if (!agreement) {
    const records = visible.filter((item) => agreementFilter === "All" || item.status === agreementFilter);
    return heading("Financing evidence", "Agreements", "Review approved terms and the consent history for your company.") + panel("Agreement versions", select("agreement-filter", "Status", options(["All", "draft", "signed", "funded", "settled", "superseded", "canceled", "defaulted"]), agreementFilter) + table(["Loan reference", "Status", "Version", "Created", "Authorized parties", "Downloads"], records.map((item) => [
      link("/app/agreements/" + item.id, escape(item.loanId.slice(0, 8))),
      item.status,
      item.version,
      escape(item.createdAt),
      readTerms(item).parties.map((party2) => escape(party2.name)).join(", "),
      button("agreement-html", "HTML", item.id) + " " + button("agreement-json", "Audit JSON", item.id)
    ])));
  }
  const terms = readTerms(agreement);
  const borrower = terms.parties[0].org === state.org;
  const party = terms.parties.find((item) => item.org === state.org && state.role === "Treasurer" || item.id === "partner" && borrower && state.role === "Partner reviewer");
  const canApprove = party && agreement.status === "draft" && terms.expires >= state.day && !agreement.consents.some((item) => item.partyId === party.id);
  return heading("Financing evidence", "Agreement " + escape(agreement.loanId.slice(0, 8)), watermark) + panel(
    "Version " + agreement.version + " \xB7 " + agreement.status,
    hintRow("Agreement evidence") + '<p>SHA-256 snapshot hash <code class="hash">' + escape(agreement.sha256) + "</code>. The hash checks snapshot consistency only.</p>" + table(["Mode", "Principal", "Financing cost", "Settlement fee included", "Total due", "Maturity", "Quote expiry"], [[
      escape(terms.mode),
      usd2(terms.principal),
      usd2(terms.financeCost),
      usd2(terms.settlementFee),
      usd2(terms.totalRepayment),
      terms.schedule.maturity,
      terms.expires
    ]]) + "<p>" + escape(terms.rate / 100 + "% " + terms.rateBasis + " \xB7 one payment \xB7 USD \xB7 no upfront fee.") + "</p>" + table(["Authorized party", "Obligation", "Allocated principal", "Consent"], terms.parties.map((member) => [
      escape(member.name),
      escape(member.obligation),
      member.id.startsWith("provider:") ? usd2(terms.allocations.filter((item) => item.provider === member.org).reduce((sum, item) => sum + item.principal, 0)) : "\u2014",
      escape(agreement.consents.find((item) => item.partyId === member.id)?.acceptedAt ?? "Pending")
    ])) + "<p>" + escape([terms.governingLaw, terms.disputeHandling, terms.defaultHandling].join(" ")) + "</p>" + (canApprove ? form(
      "approve-agreement",
      hidden("id", agreement.loanId) + hidden("agreementId", agreement.id) + hidden("version", agreement.version) + hidden("party", party.id) + consent("I approve this exact simulated agreement version as " + escape(party.name) + ".") + (party.id.startsWith("provider:") ? '<label class="check"><input type="checkbox" name="creditOptIn"> Opt in to eligible settled subscription credits.</label>' : ""),
      "Approve agreement version"
    ) : "") + (borrower && terms.expires >= state.day && ["draft", "signed"].includes(agreement.status) ? form("amend-agreement", hidden("id", agreement.loanId) + select("mode", "Financing mode", options(["partner", "network"]), terms.mode) + "<p>A new version refreshes the funding and maturity schedule and requires all parties to approve again.</p>", "Create revised version") : "") + '<div class="toolbar">' + button("agreement-html", "Download printable HTML", agreement.id) + button("agreement-json", "Download audit JSON", agreement.id) + (borrower ? link("/app/loans/" + agreement.loanId, "Back to loan") : "") + link("/app/agreements", "Back to agreements") + "</div>"
  ) + panel("Approval history", table(["Time", "Event", "Party", "Audit ID"], agreement.history.map((item) => [item.time, item.action, item.party, item.request].map(escape))));
}
function subscription() {
  const records = state.credits.filter((item) => item.org === state.org);
  const applied = appliedCredit(state, state.org);
  const head = ["Invoice", "Loan", "Credit USD", "Status", "Reason", "Audit ID"];
  exportRows = [head, ...records.map((item) => [item.invoiceId, item.loanId, item.amount / 100, item.status, item.reason, item.request])];
  return heading("ERP billing", "Subscription", "View the simulated ERP invoice and settled credits.") + kpis([["ERP base price", usd2(baseInvoice)], ["Eligible settled credit", usd2(applied)], ["Credit applied", usd2(applied)], ["Net invoice", usd2(baseInvoice - applied)]]) + panel("Credit history", "<p>A commitment alone earns no credit. Eligible provider credits apply only after settlement and positive modeled contribution. Credits cannot be withdrawn or exceed the invoice charge.</p>" + button("export", "Export credit ledger") + table(head, exportRows.slice(1).map((row) => row.map(escape))));
}
var calculator = { principal: 5e5, term: 60, borrower: 1.5, provider: 1, cost: 800, risk: 400, loss: 0 };
function networkEconomics() {
  if (state.role !== "Platform operations") return heading("Workspace", "Network economics", "Switch to the simulated Platform operations role to view aggregates.") + link("/app/settings", "Open settings", "primary");
  const sum = (field) => state.economics.reduce((total, item) => total + item[field], 0);
  const defaults2 = state.loans.filter((item) => item.status === "defaulted" && item.provider !== void 0);
  const lost = defaults2.reduce((total, item) => total + (item.loss ?? 0), 0);
  const principal = Math.round(calculator.principal * 100);
  const termCharge = termCost(principal, Math.round(calculator.borrower * 100));
  const providerInterest = termCost(principal, Math.round(calculator.provider * 100));
  const fee = termCharge - providerInterest;
  const hypothetical = {
    id: "calculator",
    principal,
    settlementFee: fee,
    serviceCost: Math.round(calculator.cost * 100),
    modeledRiskCost: Math.round(calculator.risk * 100)
  };
  const modeled = calculateEconomics({ credits: [] }, hypothetical, [{ provider: illustrativeProvider, principal, creditOptIn: true }], "preview", null).record;
  const projected = calculator.loss > 0 ? -hypothetical.serviceCost - Math.max(Math.round(calculator.loss * 100), hypothetical.modeledRiskCost) : modeled.modeledContribution;
  const credit = calculator.loss > 0 ? 0 : modeled.applied;
  return heading("Platform operations", "Network economics", "Aggregate simulated economics. No customer records appear in this view.") + panel("Finalized simulated settlements", kpis([
    ["Principal volume", usd2(sum("principal"))],
    ["Gross service fee", usd2(sum("grossFee"))],
    ["Service costs (modeled)", usd2(sum("serviceCost"))],
    ["Modeled risk cost", usd2(sum("modeledRiskCost"))],
    ["Contribution before credits (modeled)", usd2(sum("modeledContribution"))],
    ["Applied credits", usd2(sum("applied"))],
    ["Unallocated credit pool", usd2(sum("unallocatedCredit"))],
    ["Contribution after credits (modeled)", usd2(sum("contributionAfterCredits"))],
    ["Simulated default losses outside settlements", usd2(lost)]
  ]) + "<p>Modeled contribution is not realized profit. Risk cost is an assumption. Actual simulated defaults are reported separately and never award a credit.</p>") + panel(
    "Illustrative economics calculator",
    form("calculator", ["principal", "term", "borrower", "provider", "cost", "risk", "loss"].map((field, index) => input(
      field,
      [
        "Principal (USD)",
        "Term (days)",
        "Borrower term charge (%)",
        "Provider term interest (%)",
        "Service cost (USD)",
        "Modeled risk cost (USD)",
        "Defaulted principal loss (USD)"
      ][index],
      calculator[field],
      "number",
      index === 1 ? 'min="1" max="365" step="1" required' : `min="${index === 0 ? ".01" : "0"}" max="${[2, 3].includes(index) ? "100" : "1000000000"}" step=".01" required`
    )).join(""), "Recalculate") + kpis([
      ["Borrower payment if settled", usd2(principal + termCharge)],
      ["Provider receipt if settled", usd2(principal + providerInterest)],
      ["Platform gross fee if settled", usd2(fee)],
      ["Modeled contribution before credits", usd2(projected)],
      ["Eligible credit preview", usd2(credit)],
      ["Net ERP charge preview", usd2(baseInvoice - credit)],
      ["Modeled remaining contribution", usd2(projected - credit)]
    ]) + `<p>Simple annualized borrower ${(calculator.borrower * 365 / calculator.term).toFixed(3)}%, provider ${(calculator.provider * 365 / calculator.term).toFixed(3)}%, fee ${((calculator.borrower - calculator.provider) * 365 / calculator.term).toFixed(3)}%. These are not APR. Forecast only. Default produces no settled fee or credit.</p>`
  );
}
function settings() {
  return heading("Workspace", "Settings", "Manage the simulated date, role and liquidity reserve.") + panel("Demo controls", `<p>Company and role controls simulate permissions in this browser.</p><div class="toolbar">${select("role", "Role", options(roles), state.role)}
    ${form("date", input("value", "Simulated date", state.day, "date", `min="${state.day}" required`), "Advance date")}
    ${form("reserve", input("value", "Reserve floor (USD)", reserve(state) / 100, "number", 'min="0" step=".01" required'), "Save reserve")}</div>`) + panel("Reset demo", state.role === "Admin" ? form("reset", consent("Restore all ten companies and clear all simulated activity."), "Reset dataset") : "<p>Select the Admin role to reset the fixture.</p>");
}
var demoCTA = () => link("/app", "Explore interactive ERP demo", "primary");
function landing(strategy = false) {
  const home = `<section class="hero home-hero">
    <div class="home-intro">
      <div class="eyebrow">Introducing DualBridge</div>
      <h1>Payroll is due before your customers pay.</h1>
      <p>A business can have plenty of sales on paper and still run short of cash. DualBridge shows when that could happen, what\u2019s causing it, and what you can do before bills come due.</p>
      <div class="toolbar">${demoCTA()}<a href="#how-it-works">See how it works</a></div>
    </div>
    <aside class="home-example" aria-label="Example cash shortfall">
      <div class="eyebrow">Simulated example \xB7 Northstar Fabrication</div>
      <h2>$120,000 below its cash buffer in week 5</h2>
      <p>Customer payments arrive after supplier bills and payroll. Northstar\u2019s cash is projected to fall to \u2212$80,000, while its policy is to keep $40,000 on hand.</p>
      <dl><div><dt>Projected cash at the low point</dt><dd>\u2212$80,000</dd></div>
        <div><dt>Minimum cash Northstar wants to keep</dt><dd>$40,000</dd></div>
        <div><dt>Cash needed to restore the buffer</dt><dd>$120,000</dd></div></dl>
    </aside></section>
    <section id="how-it-works" class="strategy-feature" aria-labelledby="how-heading">
      <h2 id="how-heading">How DualBridge helps</h2>
      <ol class="home-steps">
        <li><strong>See the shortage early</strong><p>Use invoices, supplier bills, and payroll to project cash over the next 13 weeks. See which payments put cash below the company\u2019s buffer.</p></li>
        <li><strong>Compare ways to close the gap</strong><p>Check whether customers could pay sooner or suppliers could give you more time. If borrowing makes sense, compare simulated partner offers and see how repayment affects future cash.</p></li>
        <li><strong>Track what happens next</strong><p>Review terms, record approvals, and follow a simulated loan through funding, repayment, and the accounting entries.</p></li>
      </ol>
    </section>
    <section class="strategy-feature" aria-labelledby="dualentry-fit-heading">
      <div class="eyebrow">DualBridge\u2019s mission</div>
      <h2 id="dualentry-fit-heading">From a system of record to a system of financial action</h2>
      <p>DualBridge is a proposed AI-powered working capital network inside the ERP. Its mission is to make working capital more accessible and efficient by connecting businesses that need funding with eligible businesses that have cash to spare.</p>
      <p>DualEntry\u2019s stated ambition is to build the OS for finance. While DualEntry automates how businesses record, manage, and understand their finances, DualBridge explores how teams could act on that information by spotting cash gaps, comparing options, and tracking the decision in the same workflow.</p>
      <a href="https://www.dualentry.com/careers">Read DualEntry\u2019s stated mission</a>
    </section>
    <section class="strategy-feature" aria-labelledby="surplus-heading">
      <h2 id="surplus-heading">What if a company has cash to spare?</h2>
      <p>DualBridge checks how much cash may remain after upcoming bills and a safety buffer, even if customers pay less than forecast. In the proposed future network, eligible businesses could opt in to provide capital. The simulation shows what they could commit and what they might lose.</p>
      <a href="#product-strategy">Explore the network and business model</a>
    </section>`;
  const strategyContent = `${strategyInteractive()}
    <div class="strategy-grid">${strategySections.map(([title, body]) => panel(title, "<p>" + body + "</p>")).join("")}</div>
    ${panel("First 60 days", `<p>A proposed discovery and sandbox plan. Any live pilot would need separate approval.</p><ol class="roadmap">
      ${roadmap.map(([days, body]) => `<li><strong>${days}</strong><p>${body}</p></li>`).join("")}</ol>`)}
    ${panel("Try the treasury workflows", demoCTA())}`;
  return `<div class="landing"><header>${link("/", brand, "brand-lockup")}${strategy ? link("/", "Home") : ""}${demoCTA()}</header>
    <main><p class="disclosure">${disclaimer}</p>${strategy ? `<section class="hero"><div class="eyebrow">Product strategy</div>
      <h1>Working capital inside the ERP</h1><p>How cash intelligence, partner financing and a future network could make an AI-native ERP more valuable across the customer lifecycle.</p>${demoCTA()}</section>${strategyContent}` : `${home}<section id="product-strategy" aria-labelledby="strategy-heading"><div class="page-head">
      <div class="eyebrow">Product strategy</div><h2 id="strategy-heading" class="strategy-heading">Working capital inside the ERP</h2>
      <p>How cash intelligence, partner financing and a future network could make an AI-native ERP more valuable across the customer lifecycle.</p></div>${strategyContent}</section>`}</main>
    <footer>${disclaimer}</footer></div>`;
}
function render() {
  const route = path();
  if (route === "/" || route === "/strategy") {
    root.innerHTML = landing(route === "/strategy");
    return;
  }
  const section = route.startsWith("/app/loans/") ? "/app/loans" : route.startsWith("/app/agreements/") ? "/app/agreements" : route;
  const screen = {
    "/app": overview,
    "/app/forecast": forecastPage,
    "/app/receivables": receivables,
    "/app/capital": capital,
    "/app/loans": () => servicing(route.split("/")[3]),
    "/app/ledger": ledger,
    "/app/audit": audit,
    "/app/settings": settings,
    "/app/agreements": () => agreementsPage(route.split("/")[3]),
    "/app/subscription": subscription,
    "/app/network-economics": networkEconomics
  };
  root.innerHTML = `<div class="shell"><aside id="navigation"><a class="brand brand-lockup" href="${destination("/")}">${brand}</a><nav aria-label="Workspace">${Object.entries(nav).filter(([url]) => url !== "/app/network-economics" || state.role === "Platform operations").map(([url, label]) => `<a href="${destination(url)}" ${section === url ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</nav><div class="side-foot">SIMULATED WORKSPACE</div></aside>
    <div class="workspace"><header class="top"><button class="mobile" aria-controls="navigation" aria-expanded="false" data-action="menu">Menu</button>
    ${select("organization", "Company", companies.map((org) => [org.id, org.name]), state.org)}<time datetime="${state.day}">${state.day}</time>
    ${select("role", "Role", options(roles), state.role)}
    <button data-action="notifications" aria-label="Notifications">\u2662</button><button data-action="help">Help</button></header>
    <main><p class="disclosure">${disclaimer}</p><div class="crumb">${link("/app", "Workspace")} / ${nav[section] ?? "Unknown route"}</div>${screen[section]?.() ?? panel("Page unavailable", link("/app", "Open overview"))}</main>
    <footer>${disclaimer}</footer></div></div><dialog id="info" aria-labelledby="dialog-title"></dialog>`;
}
function update(action, values) {
  const next = mutate(state, action, values);
  localStorage.setItem(key, JSON.stringify(next));
  state = next;
  render();
}
function safe(work) {
  const message = document.querySelector("#message");
  message.textContent = "";
  try {
    work();
  } catch (error) {
    message.textContent = error.message;
  }
}
function saveFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1e3);
}
function download() {
  const csv = exportRows.map((row) => row.map((value) => '"' + String(value).replaceAll('"', '""') + '"').join(",")).join("\r\n");
  saveFile("dualbridge-" + path().split("/").at(-1) + ".csv", csv, "text/csv;charset=utf-8");
}
function downloadAgreement(id, format) {
  const agreement = visibleAgreements(state).find((item) => item.id === id);
  if (!agreement) throw Error("Agreement unavailable");
  const file = "dualbridge-agreement-" + agreement.loanId.slice(0, 8) + "-v" + agreement.version;
  if (format === "json") {
    saveFile(file + ".json", JSON.stringify({ watermark, ...agreement }, null, 2), "application/json");
    return;
  }
  saveFile(file + ".html", `<!doctype html><html lang="en"><meta charset="utf-8"><title>DualBridge agreement</title>
    <h1>${watermark}</h1><p>${disclaimer}</p><p>Version ${agreement.version} \xB7 ${escape(agreement.status)}</p>
    <p>SHA-256 <code>${escape(agreement.sha256)}</code></p><h2>Canonical terms</h2>
    <pre style="white-space:pre-wrap">${escape(JSON.stringify(readTerms(agreement), null, 2))}</pre><h2>Simulated consent evidence</h2>
    <pre style="white-space:pre-wrap">${escape(JSON.stringify(agreement.consents, null, 2))}</pre></html>`, "text/html;charset=utf-8");
}
document.addEventListener("click", (event) => {
  const flywheelButton = event.target.closest("[data-flywheel]");
  if (flywheelButton) {
    selectFlywheel(flywheelButton);
    return;
  }
  const actionButton = event.target.closest("[data-action]");
  const anchor = event.target.closest('a[href^="/"]');
  if (anchor && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    history.pushState({}, "", anchor.href);
    if (new URL(anchor.href).searchParams.has("invoice")) {
      direction = "AR";
      filter = "All";
      search = "";
    }
    render();
    window.scrollTo(0, 0);
    document.querySelector("main")?.setAttribute("tabindex", "-1");
    document.querySelector("main")?.focus();
    return;
  }
  if (!actionButton) return;
  const { action, value } = actionButton.dataset;
  safe(() => {
    if (action === "menu") {
      const open = document.querySelector("aside").classList.toggle("open");
      actionButton.setAttribute("aria-expanded", open);
      return;
    }
    if (action === "hint") {
      const dialog = document.querySelector("#info");
      dialog.innerHTML = `<h2 id="dialog-title">${escape(value)}</h2><p>${escape(hints[value])}</p>
        <form method="dialog"><button autofocus>Close</button></form>`;
      dialog.showModal();
      return;
    }
    if (["help", "notifications"].includes(action)) {
      const dialog = document.querySelector("#info");
      dialog.innerHTML = `<h2 id="dialog-title">${action === "help" ? "Demo help" : "Notifications"}</h2><p>${action === "help" ? "Review the forecast, request an offer and simulate the partner decision. Advance the date in Settings to reach maturity." : gap(state) ? "Projected reserve breach of " + usd2(gap(state)) + "." : "No projected reserve breach."}</p><form method="dialog"><button>Close</button></form>`;
      dialog.showModal();
      return;
    }
    if (action === "export") {
      download();
      return;
    }
    if (action === "agreement-html" || action === "agreement-json") {
      downloadAgreement(value, action.split("-")[1]);
      return;
    }
    if (action === "mode") {
      mode = value;
      preview = false;
      render();
      return;
    }
    if (action === "tab") {
      tab = value;
      preview = false;
    } else if (action === "direction") {
      direction = value;
    } else if (action === "week") {
      weekIndex = Number(value);
    } else if (action === "review") {
      review = Number(value);
      quoteExpiry = date(7, state.day);
    } else if (action === "journal") {
      journalDetail = value;
    } else {
      update(action, { id: value });
      return;
    }
    render();
    [...document.querySelectorAll("[data-action]")].find((item) => item.dataset.action === action && item.dataset.value === value)?.focus();
  });
});
document.addEventListener("change", (event) => safe(() => {
  const { name, value, dataset } = event.target;
  if (name === "filter") {
    filter = value;
    render();
  }
  if (name === "sort") {
    sort = value;
    render();
  }
  if (name === "agreement-filter") {
    agreementFilter = value;
    render();
  }
  if (name === "organization") {
    review = 0;
    preview = false;
    update(name, { value: Number(value) });
  }
  if (["scenario", "role", "invoice"].includes(name)) update(name, { value, id: dataset.id });
}));
document.addEventListener("submit", (event) => {
  if (event.target.matches("[data-public-simulator]")) {
    event.preventDefault();
    return;
  }
  const action = event.target.dataset.form;
  if (!action) return;
  event.preventDefault();
  safe(() => {
    const values = Object.fromEntries(new FormData(event.target));
    if (action === "search") {
      search = values.value;
      render();
      return;
    }
    if (action === "preview") {
      match = Object.fromEntries(Object.entries(values).map(([field, value]) => [field, Number(value)]));
      preview = true;
      render();
      return;
    }
    if (action === "request" || action === "request-illustrative") {
      update(action, { consent: values.consent, rate: review, expiry: action === "request" ? quoteExpiry : date(7, state.day) });
      review = 0;
      const loan = state.loans.at(-1);
      history.pushState({}, "", destination("/app/loans/" + loan.id));
      render();
      return;
    }
    if (action === "calculator") {
      const proposed = Object.fromEntries(Object.entries(values).map(([field, value]) => [field, Number(value)]));
      if (proposed.provider > proposed.borrower || proposed.loss > proposed.principal) throw Error("Provider interest cannot exceed the borrower charge, and principal loss cannot exceed principal.");
      calculator = proposed;
      render();
      return;
    }
    if (action === "commit-illustrative") {
      update(action, { consent: values.consent, amount: illustrativeTerms.principal });
      tab = "Portfolio";
      render();
      return;
    }
    if (action === "commit") {
      const amount = Math.min(Math.round(match.amount * 100), allocationLimit(state, match.target, match.concentration, match.tenor));
      update(action, { ...match, amount, consent: values.consent });
      tab = "Portfolio";
      preview = false;
      render();
      return;
    }
    if (action === "reserve") values.value = Math.round(Number(values.value) * 100);
    update(action, values);
    if (action === "reset") {
      tab = "Borrow";
      mode = "Partner financing";
      agreementFilter = "All";
      direction = "AR";
      weekIndex = 4;
      review = 0;
      search = "";
      filter = "All";
      sort = "Due date";
      preview = false;
      render();
    }
  });
});
document.addEventListener("input", (event) => {
  const simulator = event.target.closest("[data-public-simulator]");
  if (simulator) updatePublicSimulator(simulator);
});
document.addEventListener("reset", (event) => {
  if (event.target.matches("[data-public-simulator]")) setTimeout(() => updatePublicSimulator(event.target), 0);
});
window.addEventListener("popstate", render);
render();
if (location.hash === "#product-strategy") document.querySelector("#product-strategy")?.scrollIntoView();
