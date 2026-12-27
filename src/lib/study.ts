// Study paths: courses of the library put in an order in which they can be
// learned. The order is guided by the prerequisites in MIT's subject catalogue
// (catalog.mit.edu/subjects/18). The choice of courses is ours.
//
// `courses` lists course slugs, the suggested one first. A slug that is not in
// the library (a course can lose its documents) is skipped; a step that ends up
// with neither a course nor a book is dropped.

import type { BookRecord } from './schema';
import { books } from './data';
import { courseBySlug, type Course } from './courses';

type Text = { tr: string; en: string };
interface StepDef {
  title: Text;
  why: Text;
  courses: string[];
  book?: string;
}
interface PathDef {
  slug: string;
  title: Text;
  lede: Text;
  /** Slug of the path to finish first, if any. */
  after?: string;
  /** Topic whose drawing stands for the path. */
  topic: string;
  steps: StepDef[];
}
export interface Step extends Omit<StepDef, 'courses' | 'book'> {
  /** 1-based position in the path */
  n: number;
  main: Course | null;
  others: Course[];
  book: BookRecord | null;
}
export interface StudyPath extends Omit<PathDef, 'steps'> {
  steps: Step[];
}

const DEFS: PathDef[] = [
  {
    slug: 'foundations',
    title: { tr: 'Temeller', en: 'Foundations' },
    lede: {
      tr: 'Üniversite matematiğinin ilk iki yılı. Diğer bütün yollar buradan ayrılır; nereden başlayacağını bilmiyorsan buradan başla.',
      en: 'The first two years of university mathematics. Every other path branches off here, so start with this one if you are unsure.',
    },
    topic: 'analysis',
    steps: [
      {
        title: { tr: 'Tek değişkenli hesap', en: 'Single-variable calculus' },
        why: { tr: 'Limit, türev ve integral. Sonraki her ders bunlara dayanır.', en: 'Limits, derivatives and integrals. Every later course leans on them.' },
        courses: ['mit-18-01', 'toronto-mat137', 'harvard-math-1a'],
        book: 'book-strang-calculus',
      },
      {
        title: { tr: 'İspat yazmak', en: 'Writing proofs' },
        why: { tr: 'Bundan sonraki dersler hesapla değil ispatla ilerler. Okumayı ve yazmayı burada öğrenirsin.', en: 'From here on, courses move by proof rather than calculation. This is where you learn to read and write them.' },
        courses: ['princeton-mat-215', 'harvard-math-101'],
        book: 'book-book-of-proof',
      },
      {
        title: { tr: 'Çok değişkenli hesap', en: 'Multivariable calculus' },
        why: { tr: 'Kısmi türevler, katlı integraller ve vektör alanları: geometrinin, olasılığın ve fiziğin dili.', en: 'Partial derivatives, multiple integrals and vector fields: the language of geometry, probability and physics.' },
        courses: ['mit-18-02', 'harvard-math-21a', 'toronto-mat237', 'mit-18-024'],
        book: 'book-openstax-calculus-volume-3',
      },
      {
        title: { tr: 'Doğrusal cebir', en: 'Linear algebra' },
        why: { tr: 'Matrisler, vektör uzayları ve özdeğerler. Neredeyse her yolda yeniden karşına çıkar.', en: 'Matrices, vector spaces and eigenvalues. You will meet them again on almost every path.' },
        courses: ['mit-18-06', 'toronto-mat223', 'berkeley-math-110'],
        book: 'book-hefferon-linear-algebra',
      },
      {
        title: { tr: 'Diferansiyel denklemler', en: 'Differential equations' },
        why: { tr: 'Hesap ile doğrusal cebir ilk kez birlikte çalışır.', en: 'The first place where calculus and linear algebra work together.' },
        courses: ['mit-18-03', 'caltech-ma-2a', 'stanford-math-63cm'],
        book: 'book-lebl-notes-on-diffy-qs',
      },
    ],
  },
  {
    slug: 'analysis',
    title: { tr: 'Analiz', en: 'Analysis' },
    lede: {
      tr: 'Hesabın neden doğru olduğunu öğrenmekten Hilbert uzaylarına ve Fourier analizine.',
      en: 'From why calculus is true to Hilbert spaces and Fourier analysis.',
    },
    after: 'foundations',
    topic: 'functional-analysis',
    steps: [
      {
        title: { tr: 'Reel analiz', en: 'Real analysis' },
        why: { tr: 'Limit, süreklilik ve integral bu kez ispatlarıyla. Yolun geri kalanı buna dayanır.', en: 'Limits, continuity and integrals again, this time with proofs. The rest of the path rests on it.' },
        courses: ['mit-18-100a', 'mit-18-100b', 'harvard-math-112', 'peking-analysis-i'],
        book: 'book-basic-analysis',
      },
      {
        title: { tr: 'Metrik uzaylar', en: 'Metric spaces' },
        why: { tr: 'Yakınsama ve kompaktlık, sayı doğrusundan bağımsız olarak.', en: 'Convergence and compactness, freed from the number line.' },
        courses: ['mit-18-s190', 'toronto-mat327', 'ucla-math-121'],
      },
      {
        title: { tr: 'Kompleks analiz', en: 'Complex analysis' },
        why: { tr: 'Bir kez türevlenebilen kompleks fonksiyon her dereceden türevlenir. Sonuçları şaşırtıcı ve kullanışlıdır.', en: 'A complex function with one derivative has them all. The consequences are surprising and useful.' },
        courses: ['princeton-mat-330', 'mit-18-112', 'mit-18-04'],
        book: 'book-first-course-complex-analysis',
      },
      {
        title: { tr: 'Ölçü ve integral', en: 'Measure and integration' },
        why: { tr: 'Lebesgue integrali: modern analizin ve olasılığın zemini.', en: 'The Lebesgue integral, the ground under modern analysis and probability.' },
        courses: ['mit-18-125', 'princeton-mat-425', 'stanford-math-205a'],
        book: 'book-measure-integration-real-analysis',
      },
      {
        title: { tr: 'Fonksiyonel analiz', en: 'Functional analysis' },
        why: { tr: 'Sonsuz boyutta doğrusal cebir: Banach ve Hilbert uzayları.', en: 'Linear algebra in infinite dimensions: Banach and Hilbert spaces.' },
        courses: ['mit-18-102', 'berkeley-math-202b', 'princeton-mat-520'],
      },
      {
        title: { tr: 'Fourier ve harmonik analiz', en: 'Fourier and harmonic analysis' },
        why: { tr: 'Fonksiyonları dalgalara ayırmak. Buradan kısmi diferansiyel denklemlere geçilir.', en: 'Taking functions apart into waves. From here the way leads to partial differential equations.' },
        courses: ['mit-18-103', 'nyu-harmonic-analysis', 'ucla-math-247a'],
      },
    ],
  },
  {
    slug: 'algebra',
    title: { tr: 'Cebir', en: 'Algebra' },
    lede: {
      tr: 'Simetriden denklemlere, oradan cebirsel geometriye.',
      en: 'From symmetry to equations, and from there to algebraic geometry.',
    },
    after: 'foundations',
    topic: 'algebra',
    steps: [
      {
        title: { tr: 'İspatlı doğrusal cebir', en: 'Linear algebra with proofs' },
        why: { tr: 'Vektör uzayları soyut hâlleriyle. Cebirsel düşünmeye en yumuşak giriş.', en: 'Vector spaces in the abstract: the gentlest way into algebraic thinking.' },
        courses: ['berkeley-math-110', 'mit-18-700', 'toronto-mat-240', 'ucla-math-115a'],
        book: 'book-axler-linear-algebra-done-right',
      },
      {
        title: { tr: 'Gruplar, halkalar, cisimler', en: 'Groups, rings and fields' },
        why: { tr: 'Soyut cebirin üç temel yapısı.', en: 'The three basic structures of abstract algebra.' },
        courses: ['harvard-math-122', 'mit-18-703', 'mit-18-701'],
        book: 'book-judson-abstract-algebra',
      },
      {
        title: { tr: 'Galois teorisi', en: 'Galois theory' },
        why: { tr: 'Beşinci derece denklemin neden bir formülü olmadığını simetri açıklar.', en: 'Symmetry explains why the quintic has no formula.' },
        courses: ['stanford-math-121'],
      },
      {
        title: { tr: 'Temsil teorisi', en: 'Representation theory' },
        why: { tr: 'Grupları matrislerle görmek.', en: 'Seeing groups through matrices.' },
        courses: ['mit-18-712', 'oxford-b2-1', 'berkeley-math-252'],
        book: 'book-grabowski-representation-theory',
      },
      {
        title: { tr: 'Değişmeli cebir', en: 'Commutative algebra' },
        why: { tr: 'Halkalar ve modüller derinlemesine. Cebirsel geometrinin dilidir.', en: 'Rings and modules in depth: the language of algebraic geometry.' },
        courses: ['harvard-math-221', 'mit-18-705', 'berkeley-math-250b', 'oxford-b2-2'],
      },
      {
        title: { tr: 'Cebirsel geometri', en: 'Algebraic geometry' },
        why: { tr: 'Polinomların çizdiği şekiller.', en: 'The shapes that polynomials draw.' },
        courses: ['harvard-math-137', 'stanford-math-145', 'mit-18-725', 'stanford-math-216a'],
      },
    ],
  },
  {
    slug: 'number-theory',
    title: { tr: 'Sayılar teorisi', en: 'Number theory' },
    lede: {
      tr: 'Tam sayılarla ilgili kolay sorulardan sınıf cismi teorisine.',
      en: 'From easy questions about whole numbers to class field theory.',
    },
    after: 'foundations',
    topic: 'number-theory',
    steps: [
      {
        title: { tr: 'Temel sayılar teorisi', en: 'Elementary number theory' },
        why: { tr: 'Asallar, kongrüanslar ve ikinci dereceden karşılıklılık. Ağır bir ön bilgi istemez.', en: 'Primes, congruences and quadratic reciprocity, with no heavy prerequisites.' },
        courses: ['mit-18-781', 'berkeley-math-115', 'imperial-m3p14'],
        book: 'book-crisman-number-theory-in-context',
      },
      {
        title: { tr: 'Gruplar, halkalar, cisimler', en: 'Groups, rings and fields' },
        why: { tr: 'Sayıları halka olarak görmek için gereken dil.', en: 'The language you need to see numbers as rings.' },
        courses: ['mit-18-703', 'harvard-math-122'],
        book: 'book-judson-abstract-algebra',
      },
      {
        title: { tr: 'Galois teorisi', en: 'Galois theory' },
        why: { tr: 'Sayı cisimlerinin simetrileri.', en: 'The symmetries of number fields.' },
        courses: ['stanford-math-121'],
      },
      {
        title: { tr: 'Cebirsel sayılar teorisi', en: 'Algebraic number theory' },
        why: { tr: 'Tek türlü çarpanlara ayırma bozulunca ne olur, nasıl onarılır.', en: 'What happens when unique factorisation fails, and how to repair it.' },
        courses: ['stanford-math-154', 'mit-18-785', 'stanford-math-248a'],
      },
      {
        title: { tr: 'Eliptik eğriler', en: 'Elliptic curves' },
        why: { tr: 'Kriptografinin ve Fermat’nın son teoreminin arkasındaki eğriler.', en: 'The curves behind cryptography and Fermat’s last theorem.' },
        courses: ['mit-18-783', 'mit-18-704'],
      },
      {
        title: { tr: 'Sınıf cismi teorisi', en: 'Class field theory' },
        why: { tr: 'Karşılıklılık yasalarının en genel biçimi.', en: 'Reciprocity laws in their most general form.' },
        courses: ['stanford-math-249b', 'mit-18-786'],
      },
    ],
  },
  {
    slug: 'geometry-topology',
    title: { tr: 'Geometri ve topoloji', en: 'Geometry and topology' },
    lede: {
      tr: 'Şekillerin esnetilince değişmeyen yanlarından eğriliğe ve simetri gruplarına.',
      en: 'From what survives stretching to curvature and groups of symmetries.',
    },
    after: 'foundations',
    topic: 'topology',
    steps: [
      {
        title: { tr: 'Genel topoloji', en: 'General topology' },
        why: { tr: 'Süreklilik, kompaktlık ve bağlantılılık en yalın hâlleriyle.', en: 'Continuity, compactness and connectedness at their barest.' },
        courses: ['mit-18-901', 'toronto-mat327', 'ucla-math-121'],
      },
      {
        title: { tr: 'Eğriler ve yüzeyler', en: 'Curves and surfaces' },
        why: { tr: 'Eğriliği uzayda, gözünün önünde öğrenirsin.', en: 'Curvature, learned in space where you can see it.' },
        courses: ['mit-18-950', 'harvard-math-136'],
      },
      {
        title: { tr: 'Temel grup ve örtü uzayları', en: 'The fundamental group and covering spaces' },
        why: { tr: 'Bir uzaydaki delikleri cebirle saymak.', en: 'Counting the holes of a space with algebra.' },
        courses: ['harvard-math-131', 'mit-18-905', 'imperial-m3p21'],
      },
      {
        title: { tr: 'Türevlenebilir manifoldlar', en: 'Smooth manifolds' },
        why: { tr: 'Hesabı eğri uzaylara taşımak.', en: 'Taking calculus to curved spaces.' },
        courses: ['peking-differential-topology', 'berkeley-math-141', 'mit-18-101', 'toronto-mat-1300', 'mit-18-965'],
      },
      {
        title: { tr: 'Lie grupları', en: 'Lie groups' },
        why: { tr: 'Sürekli simetriler: geometri ile cebirin buluştuğu yer.', en: 'Continuous symmetries, where geometry and algebra meet.' },
        courses: ['mit-18-745', 'stanford-math-252'],
      },
    ],
  },
  {
    slug: 'probability-statistics',
    title: { tr: 'Olasılık ve istatistik', en: 'Probability and statistics' },
    lede: {
      tr: 'İlk zar atışından rastgele süreçlere ve öğrenen makinelerin matematiğine.',
      en: 'From the first roll of a die to random processes and the mathematics of learning machines.',
    },
    after: 'foundations',
    topic: 'probability',
    steps: [
      {
        title: { tr: 'İlk bakış', en: 'A first look' },
        why: { tr: 'Olasılık ve istatistik aynı derste, bol örnekle.', en: 'Probability and statistics in one course, with plenty of examples.' },
        courses: ['mit-18-05', 'harvard-math-19b'],
        book: 'book-openintro-statistics',
      },
      {
        title: { tr: 'Olasılık', en: 'Probability' },
        why: { tr: 'Rastgele değişkenler, beklenen değer ve büyük sayılar yasası.', en: 'Random variables, expectation and the law of large numbers.' },
        courses: ['mit-18-600', 'harvard-math-154'],
        book: 'book-grinstead-snell-introduction-to-probability',
      },
      {
        title: { tr: 'İstatistik', en: 'Statistics' },
        why: { tr: 'Tahmin, güven aralığı ve hipotez testi, gerekçeleriyle.', en: 'Estimation, confidence intervals and tests, with their reasons.' },
        courses: ['mit-18-650', 'mit-18-443', 'toronto-sta-302', 'berkeley-stat-210a', 'mit-18-655'],
      },
      {
        title: { tr: 'Stokastik süreçler', en: 'Stochastic processes' },
        why: { tr: 'Zamanla değişen rastlantı: Markov zincirleri ve martingaller.', en: 'Chance that unfolds in time: Markov chains and martingales.' },
        courses: ['mit-18-445', 'nyu-stochastic-processes', 'caltech-acm-217'],
      },
      {
        title: { tr: 'Ölçü teorisiyle olasılık', en: 'Probability with measure theory' },
        why: { tr: 'Limit teoremleri tam ispatlarıyla. Önce ölçü ve integral gerekir.', en: 'Limit theorems with full proofs. Needs measure and integration first.' },
        courses: ['mit-18-175', 'nyu-probability-limit-theorems'],
      },
      {
        title: { tr: 'İstatistiksel öğrenme', en: 'Statistical learning' },
        why: { tr: 'Makine öğrenmesinin neden ve ne zaman işe yaradığı.', en: 'Why, and when, machine learning works.' },
        courses: ['mit-18-657', 'mit-18-465', 'sorbonne-introduction-to-machine-learning'],
      },
    ],
  },
  {
    slug: 'applied',
    title: { tr: 'Uygulamalı matematik', en: 'Applied mathematics' },
    lede: {
      tr: 'Bir olayı denkleme dökmek, denklemi çözmek, çözülmüyorsa bilgisayarla yaklaşmak.',
      en: 'Turn a phenomenon into an equation, solve it, and when it cannot be solved, approximate it by computer.',
    },
    after: 'foundations',
    topic: 'differential-equations',
    steps: [
      {
        title: { tr: 'Matematiksel modelleme', en: 'Mathematical modelling' },
        why: { tr: 'Trafik, dalga ve ısı: denklemler nereden gelir.', en: 'Traffic, waves and heat: where equations come from.' },
        courses: ['mit-18-311'],
      },
      {
        title: { tr: 'Kısmi diferansiyel denklemler', en: 'Partial differential equations' },
        why: { tr: 'Isı, dalga ve Laplace denklemleri ile çözüm yolları.', en: 'The heat, wave and Laplace equations and ways to solve them.' },
        courses: ['mit-18-152', 'mit-18-303', 'nyu-math-ga-2490'],
      },
      {
        title: { tr: 'Sayısal analiz', en: 'Numerical analysis' },
        why: { tr: 'Hatayı ölçmek ve küçültmek.', en: 'Measuring error, and making it small.' },
        courses: ['mit-18-330', 'cambridge-numerical-analysis'],
        book: 'book-brin-tea-time-numerical-analysis',
      },
      {
        title: { tr: 'Sayısal doğrusal cebir', en: 'Numerical linear algebra' },
        why: { tr: 'Milyonlarca bilinmeyenli sistemleri kararlı biçimde çözmek.', en: 'Solving systems with millions of unknowns, stably.' },
        courses: ['mit-18-335j', 'epfl-advanced-numerical-analysis'],
      },
      {
        title: { tr: 'Optimizasyon', en: 'Optimization' },
        why: { tr: 'En iyi seçeneği bulmak: doğrusal ve konveks problemler.', en: 'Finding the best option: linear and convex problems.' },
        courses: ['mit-15-093j', 'mit-6-253', 'mit-6-079', 'princeton-ele-522', 'ucla-math-164', 'toronto-apm-236'],
      },
      {
        title: { tr: 'Denklemleri bilgisayarda çözmek', en: 'Solving PDEs by computer' },
        why: { tr: 'Önceki adımların hepsi burada birleşir.', en: 'All the earlier steps come together here.' },
        courses: ['mit-18-336'],
      },
    ],
  },
  {
    slug: 'discrete',
    title: { tr: 'Ayrık matematik ve hesaplama', en: 'Discrete mathematics and computation' },
    lede: {
      tr: 'Saymak, bağlamak ve hesaplanabilir olanın sınırını çizmek.',
      en: 'Counting, connecting, and finding the edge of what can be computed.',
    },
    topic: 'combinatorics',
    steps: [
      {
        title: { tr: 'Ayrık matematik', en: 'Discrete mathematics' },
        why: { tr: 'Sayma, olasılık, çizgeler ve algoritmalar tek derste.', en: 'Counting, probability, graphs and algorithms in one course.' },
        courses: ['mit-18-200', 'toronto-mat344', 'mit-18-310'],
        book: 'book-levin-discrete-mathematics-open-introduction',
      },
      {
        title: { tr: 'Çizge teorisi', en: 'Graph theory' },
        why: { tr: 'Noktalar ve çizgiler: boyama, eşleme ve bağlantılılık.', en: 'Points and lines: colouring, matching and connectivity.' },
        courses: ['epfl-graph-theory', 'mit-18-315-2'],
        book: 'book-keller-trotter-applied-combinatorics',
      },
      {
        title: { tr: 'Mantık ve hesaplanabilirlik', en: 'Logic and computability' },
        why: { tr: 'Neyi ispatlayabiliriz, neyi hesaplayabiliriz.', en: 'What can be proved, and what can be computed.' },
        courses: ['berkeley-math-125a', 'toronto-csc-438', 'mit-18-404j', 'nus-ma3219'],
        book: 'book-friendly-intro-mathematical-logic',
      },
      {
        title: { tr: 'Cebirsel kombinatorik', en: 'Algebraic combinatorics' },
        why: { tr: 'Saymak için cebir kullanmak.', en: 'Using algebra to count.' },
        courses: ['mit-18-212', 'mit-18-318'],
      },
      {
        title: { tr: 'Olasılıksal yöntem', en: 'The probabilistic method' },
        why: { tr: 'Bir şeyin var olduğunu, onu rastgele seçerek ispatlamak.', en: 'Proving that something exists by picking it at random.' },
        courses: ['mit-18-226'],
      },
      {
        title: { tr: 'Toplamsal kombinatorik', en: 'Additive combinatorics' },
        why: { tr: 'Büyük yapılarda kaçınılmaz düzen: Szemerédi ve Roth teoremleri.', en: 'Unavoidable order in large structures: the theorems of Szemerédi and Roth.' },
        courses: ['mit-18-225', 'mit-18-217'],
      },
    ],
  },
  {
    slug: 'mathematical-physics',
    title: { tr: 'Matematiksel fizik', en: 'Mathematical physics' },
    lede: {
      tr: 'Newton’dan kuantuma ve genel göreliliğe, çoğunlukla Cambridge notlarıyla.',
      en: 'From Newton to quantum mechanics and general relativity, mostly with notes from Cambridge.',
    },
    after: 'foundations',
    topic: 'mathematical-physics',
    steps: [
      {
        title: { tr: 'Dinamik ve özel görelilik', en: 'Dynamics and special relativity' },
        why: { tr: 'Kuvvet, enerji ve hareket, matematikçi gözüyle.', en: 'Forces, energy and motion through a mathematician’s eyes.' },
        courses: ['cambridge-dynamics-and-relativity', 'cambridge-dynamics'],
      },
      {
        title: { tr: 'Vektör hesabı', en: 'Vector calculus' },
        why: { tr: 'Alanların dili: diverjans, rotasyonel ve integral teoremleri.', en: 'The language of fields: divergence, curl and the integral theorems.' },
        courses: ['cambridge-vector-calculus'],
        book: 'book-corral-vector-calculus',
      },
      {
        title: { tr: 'Elektromanyetizma', en: 'Electromagnetism' },
        why: { tr: 'Dört denklem, bütün ışık.', en: 'Four equations, all of light.' },
        courses: ['cambridge-electromagnetism', 'cambridge-electrodynamics'],
      },
      {
        title: { tr: 'Klasik mekanik', en: 'Classical mechanics' },
        why: { tr: 'Lagrange ve Hamilton: kuantuma geçişin köprüsü.', en: 'Lagrange and Hamilton, the bridge to the quantum world.' },
        courses: ['cambridge-classical-dynamics', 'imperial-m345a16'],
      },
      {
        title: { tr: 'Kuantum mekaniği', en: 'Quantum mechanics' },
        why: { tr: 'Doğrusal cebir ile olasılığın fizik olduğu yer.', en: 'Where linear algebra and probability become physics.' },
        courses: ['cambridge-quantum-mechanics', 'peking-quantum-theory', 'cambridge-applications-of-quantum-mechanics'],
      },
      {
        title: { tr: 'Genel görelilik', en: 'General relativity' },
        why: { tr: 'Kütleçekimi, eğriliğin kendisidir.', en: 'Gravity is curvature itself.' },
        courses: ['cambridge-general-relativity', 'cambridge-part-iii-general-relativity'],
      },
    ],
  },
];

const bookById = new Map(books.map((b) => [b.id, b]));

export const studyPaths: StudyPath[] = DEFS.map((p) => {
  const steps = p.steps
    .map((s) => {
      const found = s.courses.map((c) => courseBySlug.get(c)).filter((c): c is Course => !!c);
      const book = s.book ? bookById.get(s.book) : undefined;
      if (s.book && !book) throw new Error(`study path "${p.slug}": unknown book ${s.book}`);
      return { title: s.title, why: s.why, n: 0, main: found[0] ?? null, others: found.slice(1), book: book ?? null };
    })
    .filter((s) => s.main || s.book)
    .map((s, i) => ({ ...s, n: i + 1 }));
  return { ...p, steps };
});
export const studyPathBySlug = new Map(studyPaths.map((p) => [p.slug, p]));

export interface Place {
  path: StudyPath;
  step: Step;
  prev: Step | null;
  next: Step | null;
}
/** Where a course appears in the paths; places where it is the suggested course come first. */
export function placesOf(slug: string): Place[] {
  const out: (Place & { main: boolean })[] = [];
  for (const path of studyPaths)
    for (const [i, step] of path.steps.entries()) {
      const main = step.main?.slug === slug;
      if (main || step.others.some((c) => c.slug === slug)) out.push({ path, step, prev: path.steps[i - 1] ?? null, next: path.steps[i + 1] ?? null, main });
    }
  return out.sort((a, b) => Number(b.main) - Number(a.main));
}
