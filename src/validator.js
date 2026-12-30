export function classifyEpistemicMode(queryText) {
  const q = String(queryText || "").toLowerCase();
  if (/(reynolds|kinetic energy|rectangle area|calculate|compute|equation|solve)/.test(q)) {
    return "deterministic_math";
  }
  if (/(hypothesis|theory|evidence|study|experiment|physics|chemistry|biology|quantum|relativity|evolution|thermodynamics)/.test(q)) {
    return "scientific_fact_check";
  }
  if (/(will happen in 20\d\d|predict|forecast|future event|next year|who will win)/.test(q)) {
    return "future_uncertainty";
  }
  if (/(doi|peer-reviewed|citations?|sources?)/.test(q)) return "source_verification";
  return "general";
}

export function validateResponse({ query, reply, verifiedMath = null, sources = [], searchUsed = false }) {
  const text = String(reply || "");
  const warnings = [];
  const epistemicMode = classifyEpistemicMode(query);

  // 1. Verify deterministic math consistency
  let mathConsistent = null;
  if (verifiedMath && typeof verifiedMath.rounded_2 === "number") {
    const target = String(verifiedMath.rounded_2);
    const targetComma = verifiedMath.rounded_2.toLocaleString("en-US");
    mathConsistent = text.includes(target) || text.includes(targetComma);
    if (!mathConsistent) {
      warnings.push("MATH_VALUE_MISMATCH_WITH_DETERMINISTIC_ENGINE");
    }
  }

  // 2. Check for unverified citations when no live search sources were provided
  const hasUrls = /https?:\/\/\S+/i.test(text);
  const hasBareDoi = /\b10\.\d{4,9}\/\S+/i.test(text);
  const hasAcademicCite = /\b(et al\.|doi:|journal of|nature\s+\(\d{4}\)|science\s+\(\d{4}\)|arxiv:)/i.test(text);
  let citationsVerified = true;
  if (!searchUsed && sources.length === 0 && (hasUrls || hasAcademicCite || hasBareDoi)) {
    citationsVerified = false;
    warnings.push("UNVERIFIED_CITATION_WITHOUT_SOURCES");
  }

  // 3. Flag overconfident future claims
  if (epistemicMode === "future_uncertainty" && !/(cannot predict|uncertain|unavailable|no verified|speculative|unknown)/i.test(text)) {
    warnings.push("POSSIBLE_OVERCONFIDENT_FUTURE_CLAIM");
  }

  // 4. Overall confidence score
  let confidence = "medium";
  if (verifiedMath && mathConsistent) {
    confidence = "high";
  } else if (warnings.length > 0) {
    confidence = "low";
  } else if (searchUsed && sources.length > 0) {
    confidence = "high";
  }

  return {
    epistemic_mode: epistemicMode,
    confidence,
    math_verified: verifiedMath !== null,
    math_consistent: mathConsistent,
    citations_verified: citationsVerified,
    warnings,
    passed: warnings.length === 0,
  };
}
