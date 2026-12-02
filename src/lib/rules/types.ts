import type { AppliesTo, DocumentType, QuestionnaireAnswers, RequirementCategory } from '../../types/models';

/** A setup answer the rule depends on. "cooks" = propane, hood, fryer or generator. */
export type RuleCondition = keyof QuestionnaireAnswers | 'cooks';

/**
 * One permit/license/inspection rule. Rules live in the database so a new city or a changed fee
 * reaches every user without an app update. A rule with no state/county/city is a template that
 * applies anywhere at its level; a more specific rule lists the templates it `replaces`.
 *
 * Text may use {state}, {stateCode}, {county}, {city} and {place}.
 */
export type Rule = {
  id: string;
  version: number;
  status: 'published' | 'pending' | 'retired';
  /** state/county/city: once per place at that level. business: once per business. */
  level: 'state' | 'county' | 'city' | 'business';
  state?: string;
  county?: string;
  city?: string;
  appliesTo: AppliesTo;
  /** Applies when ANY of these answers is yes. Empty = always. */
  when?: RuleCondition[];
  replaces?: string[];
  /** Per-unit rules only: which kinds of unit. Unset = trucks and trailers ("mobile"). */
  units?: Array<'mobile' | 'fixed'>;
  title: string;
  description: string;
  category: RequirementCategory;
  requiredDocumentType?: DocumentType;
  renewalIntervalDays?: number;
  sourceAgency: string;
  sourceContact?: string;
  sourceUrl?: string;
  /** Set when checked against the agency's own published material. Unset = general guidance. */
  verifiedOn?: string;
};
