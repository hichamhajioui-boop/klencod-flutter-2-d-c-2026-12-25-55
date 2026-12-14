import type { Article, Category, Law, LawStatus } from '../types/legal';

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Expanded Arabic / Darija / French query expansion
const SYNONYM_GROUPS: string[][] = [
  ['فصل', 'طرد', 'فصلت', 'جرى', 'جرا', 'طردني', 'خرجني', 'الشغل', 'العمل', 'الخدمة', 'مشغل', 'الباترون', 'الكونطرا', 'تعويض', 'انذار', 'licenciement', 'travail', 'employeur', 'travailleur', 'renvoi', 'abusif', 'cnss'],
  ['راتب', 'راتبي', 'اجر', 'اجري', 'الخلصة', 'خلصة', 'الماندة', 'تاخر', 'تعطل', 'ماخلصنيش', 'شهرية', 'سميك', 'salaire', 'paie', 'retard', 'remuneration', 'smig'],
  ['كراء', 'الكراء', 'مكري', 'مكتري', 'اكراء', 'افراغ', 'كاري', 'مول الدار', 'سكن', 'ضمانة', 'السومة', 'الزيادة', 'تخريج', 'الدار', 'loyer', 'bail', 'locataire', 'proprietaire', 'expulsion', 'immobilier'],
  ['جار', 'جاري', 'جيران', 'ضجيج', 'صداع', 'تسرب', 'جوار', 'مضار', 'voisin', 'voisinage', 'bruit', 'trouble'],
  ['حادث', 'حادثة', 'سير', 'مرور', 'طريق', 'كسيدة', 'طوموبيل', 'فرار', 'جرح', 'رخصة', 'السياقة', 'البيرمي', 'نقط', 'تامين', 'محجز', 'فوريان', 'مخالفة', 'بروصي', 'الكونسطا', 'accident', 'route', 'circulation', 'voiture', 'permis', 'assurance'],
  ['منتج', 'معيب', 'عيب', 'سلعة', 'شريت', 'شراء', 'تراجع', 'ارجاع', 'فاتورة', 'انترنت', 'مستهلك', 'ضمان', 'اشهار', 'تيليفون', 'خاسر', 'مغشوش', 'تبدال', 'consommateur', 'produit', 'defaut', 'garantie', 'retractation', 'remboursement'],
  ['طلاق', 'تطليق', 'شقاق', 'نفقة', 'حضانة', 'زوج', 'زوجة', 'اطفال', 'صداق', 'متعة', 'اسرة', 'الطلاق الاتفاقي', 'الولاد', 'راجلي', 'مراتي', 'divorce', 'chiqaq', 'pension', 'nafaqa', 'garde', 'hadana', 'famille', 'mariage'],
  ['جنسية', 'وثائق', 'بطاقة', 'البطاقة الوطنية', 'لاكارط', 'جواز', 'باسبور', 'حالة مدنية', 'ازدياد', 'ولادة', 'تصحيح', 'nationalite', 'etat civil', 'cnie', 'passeport', 'naissance'],
  ['شركة', 'تجارة', 'شيك', 'شيك خاوي', 'بدون رصيد', 'سجل تجاري', 'اصل تجاري', 'فاتورة', 'اداء', 'تاخير', 'الترايتا', 'sarl', 'commerce', 'cheque', 'registre', 'societe', 'fonds', 'paiement'],
  ['نصب', 'احتيال', 'سرقة', 'خداع', 'ترامي', 'حيازة', 'escroquerie', 'fraude', 'penal', 'plainte', 'جريمة', 'حبس'],
  ['دعوى', 'محكمة', 'مقال', 'استعجالي', 'مستعجلات', 'تبليغ', 'مفوض', 'قضائي', 'خبرة', 'tribunal', 'refere', 'procedure', 'huissier', 'المسطرة المدنية'],
  ['دستور', 'حرية', 'حقوق', 'مساواة', 'معلومة', 'اعتقال', 'صمت', 'براءة', 'constitution', 'liberte', 'egalite'],
  ['التزامات', 'عقود', 'مدني', 'تقادم', 'تعويض', 'مسؤولية', 'تقصير', 'تحفيظ', 'تيتر', 'ملكية', 'عقد عرفي', 'موثق', 'عدول', 'doc', 'contrat', 'titre foncier'],
  ['حراسة نظرية', 'وكيل الملك', 'نيابة عامة', 'شكاية', 'محضر', 'مسطرة جنائية', 'عقوبات بديلة', 'منفعة عامة', 'غرامة يومية', 'سوار', 'garde a vue', 'parquet', 'peine alternative'],
  ['ضريبة', 'ضرائب', 'دخل', 'قيمة مضافة', 'شركات', 'اعفاء', 'تظلم', 'impot', 'cgi', 'tva', 'ir', 'is', 'fisc', 'taxe'],
];

const STOPWORDS = new Set([
  'من', 'في', 'علي', 'على', 'عن', 'مع', 'الي', 'إلى', 'او', 'أو', 'ثم',
  'هذا', 'هذه', 'ذلك', 'التي', 'الذي', 'اللي', 'ديال', 'تاع', 'عندي', 'لدي',
  'بلا', 'بغيت', 'اريد', 'أريد', 'واش', 'شنو', 'اشنو', 'كيفاش', 'علاش',
  'فوقاش', 'امتى', 'ليا', 'لي', 'ليك', 'معايا', 'فيه', 'فيها', 'منه', 'منها',
  'هو', 'هي', 'هم', 'انا', 'أنا', 'حنا', 'انت', 'ما', 'لا', 'غير', 'بزاف',
  'le', 'la', 'les', 'de', 'du', 'des', 'un', 'une', 'et', 'ou', 'en', 'au', 'aux', 'pour', 'par', 'avec', 'sans', 'mon', 'ma', 'mes',
]);

export function expandTokens(rawQuery: string): string[] {
  const norm = normalizeText(rawQuery);
  if (!norm) return [];
  const rawTokens = norm.split(' ').filter((t) => t.length >= 2);
  const meaningfulTokens = rawTokens.filter((t) => !STOPWORDS.has(normalizeText(t)));
  const baseTokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;
  const expanded = new Set<string>(baseTokens);

  for (const token of baseTokens) {
    for (const group of SYNONYM_GROUPS) {
      const normalizedGroup = group.map(normalizeText);
      if (normalizedGroup.some((g) => g.includes(token) || token.includes(g))) {
        for (const item of normalizedGroup) {
          expanded.add(item);
        }
      }
    }
  }
  return Array.from(expanded);
}

export interface SearchFilters {
  categoryId?: string;
  status?: LawStatus | 'all';
  yearFrom?: string;
  semanticQuery?: string;
}

export interface SearchResults {
  laws: Law[];
  articles: Article[];
  categories: Category[];
}

export function searchLegalCorpus(
  query: string,
  categories: Category[],
  laws: Law[],
  articles: Article[],
  filters: SearchFilters = {}
): SearchResults {
  const normQuery = normalizeText(query);
  const normSemantic = filters.semanticQuery ? normalizeText(filters.semanticQuery) : '';
  const combinedTokens = Array.from(
    new Set([
      ...expandTokens(query),
      ...(filters.semanticQuery ? expandTokens(filters.semanticQuery) : []),
    ])
  );

  const filteredLawsPool = laws.filter((law) => {
    if (filters.categoryId && filters.categoryId !== 'all' && law.category_id !== filters.categoryId) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && law.status !== filters.status) {
      return false;
    }
    if (filters.yearFrom && filters.yearFrom !== 'all') {
      const updateYear = law.last_updated_at.slice(0, 4);
      if (updateYear < filters.yearFrom) return false;
    }
    return true;
  });

  const allowedLawIds = new Set(filteredLawsPool.map((l) => l.id));

  if (!normQuery && !normSemantic) {
    return {
      laws: filteredLawsPool,
      articles: articles.filter((a) => allowedLawIds.has(a.law_id)),
      categories:
        filters.categoryId && filters.categoryId !== 'all'
          ? categories.filter((c) => c.id === filters.categoryId)
          : categories,
    };
  }

  const scoreText = (haystack: string, weight: number): number => {
    const normHay = normalizeText(haystack);
    let score = 0;
    if (normQuery && normHay.includes(normQuery)) score += weight * 3;
    if (normSemantic && normHay.includes(normSemantic)) score += weight * 3;
    for (const tok of combinedTokens) {
      if (normHay.includes(tok)) score += weight;
    }
    return score;
  };

  const matchedCategories = categories
    .map((cat) => {
      const score =
        scoreText(cat.name_ar, 4) +
        scoreText(cat.name_fr, 4) +
        scoreText(cat.description, 2);
      return { cat, score };
    })
    .filter(
      (item) =>
        item.score > 0 &&
        (!filters.categoryId || filters.categoryId === 'all' || item.cat.id === filters.categoryId)
    )
    .sort((a, b) => b.score - a.score)
    .map((item) => item.cat);

  const matchedLaws = filteredLawsPool
    .map((law) => {
      const score =
        scoreText(law.title_ar, 5) +
        scoreText(law.title_fr, 5) +
        scoreText(law.summary_ar, 3) +
        scoreText(law.summary_fr, 3) +
        scoreText(law.official_reference, 2);
      return { law, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.law);

  const matchedArticles = articles
    .filter((article) => allowedLawIds.has(article.law_id))
    .map((article) => {
      const parentLaw = laws.find((l) => l.id === article.law_id);
      const score =
        scoreText(article.title, 5) +
        scoreText(article.article_number, 5) +
        scoreText(article.original_text, 3) +
        scoreText(article.simple_explanation, 4) +
        scoreText(article.darija_explanation, 3) +
        (parentLaw ? scoreText(parentLaw.title_fr, 2) + scoreText(parentLaw.title_ar, 2) : 0);
      return { article, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.article);

  return {
    laws: matchedLaws,
    articles: matchedArticles,
    categories: matchedCategories,
  };
}

export function retrieveRelevantArticlesForAssistant(
  question: string,
  laws: Law[],
  articles: Article[],
  categories: Category[],
  maxResults = 6,
  semanticQuery?: string
): { articles: Article[]; laws: Law[] } {
  const results = searchLegalCorpus(question, categories, laws, articles, { semanticQuery });
  const selectedArticles = results.articles.slice(0, maxResults);

  if (selectedArticles.length === 0 && results.laws.length > 0) {
    const fallbackLawIds = new Set(results.laws.slice(0, 2).map((l) => l.id));
    for (const art of articles) {
      if (fallbackLawIds.has(art.law_id) && selectedArticles.length < 4) {
        selectedArticles.push(art);
      }
    }
  }

  const relevantLawIds = new Set(selectedArticles.map((a) => a.law_id));
  const selectedLaws = laws.filter((l) => relevantLawIds.has(l.id));

  return { articles: selectedArticles, laws: selectedLaws };
}
