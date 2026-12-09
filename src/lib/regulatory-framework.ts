/**
 * Regulatory analysis framework (WP-1.8).
 *
 * Twelve dimensions applied to the two California bills. Each separates four kinds of
 * statement, because conflating them is how a bill becomes a verdict: what the text
 * requires, what has been demonstrated, what it is estimated to cost, and what we
 * merely suspect.
 *
 * There is deliberately no scoring, weighting or aggregate. A composite index would
 * become the argument instead of the provisions.
 */
export interface DimensionSide {
  text: string;
  evidence: string[];
}

export interface Dimension {
  id: string;
  name: string;
  question: string;
  ab1: DimensionSide;
  sb27: DimensionSide;
  demonstrated: string;
  estimated: string;
  hypothesis: string;
}

export const DIMENSIONS: Dimension[] = [
  {
    id: 'applicability',
    name: 'Applicability',
    question: 'Who is inside the rule, and by what test?',
    ab1: {
      text: 'Frontier developers. A frontier model is one trained with more than 10^25 integer or floating-point operations, counting fine-tuning, reinforcement learning and synthetic-data compute, or one with dangerous capabilities regardless of compute.',
      evidence: ['EV-0019'],
    },
    sb27: {
      text: 'Very large frontier developers: those incurring more than $1,000,000,000 in affiliate-wide expenditures for research, development, evaluation, security or related activities in the preceding 12 months.',
      evidence: ['EV-0021'],
    },
    demonstrated: 'None. Neither bill has been enacted or applied to any firm.',
    estimated:
      'No independent cost estimate exists in our corpus; the sponsors publish none that we retrieved.',
    hypothesis:
      'A size test is a more stable anchor than a compute test, because compute is self-reported and, by Anthropic own argument, a weak proxy for capability. Untested.',
  },
  {
    id: 'thresholds',
    name: 'Compute and financial thresholds',
    question: 'What numbers decide coverage?',
    ab1: {
      text: 'Compute: greater than 10^25 FLOPs. Financial: an affiliate-wide revenue test and a frontier research and development expenditure test both appear in the introduced text, with the sponsor describing the operative line as more than $100M per year on frontier research and development.',
      evidence: ['EV-0019', 'EV-0010'],
    },
    sb27: {
      text: 'Compute: 10^26 replaced by 10^25. Financial: more than $1,000,000,000 in qualifying expenditures over twelve months.',
      evidence: ['EV-0021'],
    },
    demonstrated: 'None. No enforcement has occurred.',
    estimated:
      'Anthropic states most of its 2026 models were trained below 1e26 FLOPs, so a 1e25 line would capture more of its own models than the previous line did.',
    hypothesis:
      'Lowering the compute line while adding a size test moves the boundary from the largest training runs to the largest balance sheets. Whether that helps or hurts entrants is a hypothesis.',
  },
  {
    id: 'exemptions',
    name: 'Exemptions',
    question: 'Who is carved out, and how wide is the carve-out?',
    ab1: {
      text: 'The strongest obligations attach only to large frontier developers; other frontier developers face a narrower set. The sponsor describes the design as protecting smaller firms.',
      evidence: ['EV-0010'],
    },
    sb27: {
      text: 'Reporting obligations attach to very large frontier developers, leaving smaller frontier developers outside the reporting duty.',
      evidence: ['EV-0021'],
    },
    demonstrated: 'None. No exemption has yet been interpreted or applied.',
    estimated: 'Not estimated.',
    hypothesis:
      'A carve-out written as a size test is more durable than one written as a purpose test, because size is measurable at filing.',
  },
  {
    id: 'obligations',
    name: 'Compliance obligations',
    question: 'What must a covered firm actually do?',
    ab1: {
      text: 'Assessment, testing and mitigation of catastrophic risk before internal use and before release; continuous human oversight during research, development, assessment, use and release; incident reporting within 24 hours, and within one hour where lives are at imminent risk; record preservation for five years on request.',
      evidence: ['EV-0009', 'EV-0019'],
    },
    sb27: {
      text: 'Research and development reporting for very large frontier developers, added to the existing transparency framework in Section 22757.11.',
      evidence: ['EV-0021'],
    },
    demonstrated: 'None.',
    estimated:
      'No published compliance-cost estimate was retrieved. Any figure we produced ourselves would be a model, not a measurement.',
    hypothesis:
      'Reporting duties cost less per firm than embedded supervision, so a reporting-only bill is unlikely to change market structure on its own.',
  },
  {
    id: 'entry-barriers',
    name: 'Potential barriers to entry',
    question: 'Does the rule raise the cost of entering, and for whom?',
    ab1: {
      text: 'Embedded evaluators and continuous oversight require staff and process, but attach to large frontier developers.',
      evidence: ['EV-0019', 'EV-0010'],
    },
    sb27: {
      text: 'Reporting duties attach only above a $1 billion expenditure line.',
      evidence: ['EV-0021'],
    },
    demonstrated:
      'Nothing demonstrated. No firm has entered or exited a market because of these bills, which are not law.',
    estimated: 'Not estimated.',
    hypothesis:
      'The plausible barrier is not the size-tested duty but the compute line: a firm under the size threshold may still cross the compute threshold, so the cost lands on a mid-sized challenger rather than a startup. This is the version of the capture thesis worth testing, and it is currently unevidenced.',
  },
  {
    id: 'research-freedom',
    name: 'Research freedom',
    question: 'Does the rule reach internal research, and how?',
    ab1: {
      text: 'Internal use is in scope: assessment and mitigation are required before internal deployment, and oversight is required during research and development.',
      evidence: ['EV-0019', 'EV-0009'],
    },
    sb27: {
      text: 'Reaches research and development indirectly, through reporting rather than through permission.',
      evidence: ['EV-0021'],
    },
    demonstrated:
      'No government restriction on research is documented in this corpus. The only documented restriction on cryptographic research is a commercial usage-policy term, not a statute.',
    estimated: 'Not estimated.',
    hypothesis:
      'Reporting that reaches internal research creates a record a regulator can act on later; permission requirements act immediately. The first is cheaper and slower, the second faster and costlier.',
  },
  {
    id: 'evaluator-independence',
    name: 'Evaluator independence',
    question: 'Who appoints the evaluator, and who can remove them?',
    ab1: {
      text: 'State-assigned embedded evaluators, with a process for a developer to object to an assignment on stated grounds and for the evaluator to request replacement. Evaluators perform a new state function and may be independent contractors.',
      evidence: ['EV-0019', 'EV-0002'],
    },
    sb27: {
      text: 'Relies on the existing transparency framework rather than creating an evaluator function.',
      evidence: ['EV-0021'],
    },
    demonstrated: 'None. No evaluator has been appointed.',
    estimated: 'Not estimated.',
    hypothesis:
      'State assignment is the provision most likely to be contested, because it is where an agency reaches inside a firm. Removal, recusal and post-employment rules will decide whether it is supervision or decoration.',
  },
  {
    id: 'conflicts',
    name: 'Conflicts of interest',
    question: 'What stops the supervised from choosing the supervisor?',
    ab1: {
      text: 'Assignment by the office, with a stated objection route, is the conflict-control mechanism visible in the introduced text.',
      evidence: ['EV-0019'],
    },
    sb27: {
      text: 'No evaluator-conflict provision identified in the introduced text.',
      evidence: ['EV-0021'],
    },
    demonstrated: 'None.',
    estimated: 'Not estimated.',
    hypothesis:
      'Revolving-door rules, not appointment rules, determine evaluator independence over time. Neither introduced text contains an explicit cooling-off period; absence in an introduced bill is not absence in a later version.',
  },
  {
    id: 'transparency',
    name: 'Transparency',
    question: 'What becomes public, and what stays confidential?',
    ab1: {
      text: 'Risk reporting with a route for the embedded evaluator to disagree in writing with a developer claims, and reporting of critical incidents to the state.',
      evidence: ['EV-0019', 'EV-0009'],
    },
    sb27: {
      text: 'Titled around research and development reports; the reporting content is the substance of the bill.',
      evidence: ['EV-0021'],
    },
    demonstrated: 'None.',
    estimated: 'Not estimated.',
    hypothesis:
      'A report the regulator can read but the public cannot is transparency for the state, not for the reader. Whether these reports are published is the most consequential drafting detail we have not resolved.',
  },
  {
    id: 'due-process',
    name: 'Due process',
    question: 'What stops emergency power becoming routine power?',
    ab1: {
      text: 'The Office of Emergency Services may issue emergency orders including suspending training, use or release, under an added Government Code section. The essay behind much of this proposes that blocking decisions be subject to a well-defined administrative process to avoid arbitrary, secretive judgement calls.',
      evidence: ['EV-0019', 'EV-0001'],
    },
    sb27: {
      text: 'Pacing authority described by the Attorney General as resting with the Office of Emergency Services, with reporting and transparency provisions.',
      evidence: ['EV-0011'],
    },
    demonstrated: 'None.',
    estimated: 'Not estimated.',
    hypothesis:
      'Emergency authority with an urgency clause is the highest-risk combination in either bill: fast effect, low deliberation. The administrative-process provisions matter more than the threshold numbers everyone argues about.',
  },
  {
    id: 'accountability',
    name: 'Accountability and enforcement',
    question: 'Who answers for a wrong call, and what is the remedy?',
    ab1: {
      text: 'Whistleblower protections extended to employees, former employees, contractors, subcontractors, unpaid advisors, board members and corporate officers through amendments to the Labor Code.',
      evidence: ['EV-0009', 'EV-0019'],
    },
    sb27: {
      text: 'Relies on the existing enforcement architecture of the transparency act.',
      evidence: ['EV-0021'],
    },
    demonstrated: 'None.',
    estimated: 'Not estimated.',
    hypothesis:
      'Whistleblower channels are the cheapest accountability mechanism in the package and the most likely to surface evidence a regulator could not otherwise obtain. They are also the least discussed.',
  },
  {
    id: 'review',
    name: 'Review and sunset',
    question: 'How does a bad rule get fixed?',
    ab1: {
      text: 'No sunset provision identified in the introduced text. The bill carries an urgency clause and takes effect immediately.',
      evidence: ['EV-0019'],
    },
    sb27: {
      text: 'No sunset provision identified in the introduced text. Urgency clause, immediate effect.',
      evidence: ['EV-0021'],
    },
    demonstrated: 'None. Nothing has been enacted, so nothing has been reviewed.',
    estimated: 'Not estimated.',
    hypothesis:
      'A rule with an urgency clause and no sunset is harder to correct than a rule with either. That is a drafting observation, not a prediction about these authors.',
  },
];
