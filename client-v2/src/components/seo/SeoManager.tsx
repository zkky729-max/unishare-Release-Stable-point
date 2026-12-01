import { useEffect } from "react";
import { useLocation } from "react-router-dom";

interface PageMetadata {
  title: string;
  description: string;
  indexable: boolean;
}

const SITE_URL = "https://joinunishare.com";
const DEFAULT_DESCRIPTION =
  "UniShare منصة جامعية رقمية لتنظيم المعرفة الأكاديمية وتشجيع مشاركة الدروس والموارد والتعاون بين الطلبة.";

const PUBLIC_ROUTES: Array<{
  pattern: RegExp;
  title: string;
  description: string;
}> = [
  {
    pattern: /^\/$/,
    title: "UniShare | المنصة الجامعية لمشاركة المعرفة",
    description: DEFAULT_DESCRIPTION,
  },
  {
    pattern: /^\/about\/?$/,
    title: "عن UniShare | الرؤية والمنهجية",
    description:
      "تعرّف على رؤية UniShare ومنهجيتها في تنظيم المعرفة الأكاديمية والتعاون بين الطلبة والأساتذة.",
  },
  {
    pattern: /^\/volunteer\/?$/,
    title: "التطوع والمساهمة | UniShare",
    description:
      "اكتشف فرق UniShare ومجالات المساهمة في جمع المحتوى والتنسيق الأكاديمي والمعالجة والمراجعة والتصميم.",
  },
  {
    pattern: /^\/countries\/?$/,
    title: "الدول | UniShare",
    description:
      "استكشف الدول والبيئات الجامعية المتاحة ضمن الدليل الأكاديمي في UniShare.",
  },
  {
    pattern: /^\/universities\/?$/,
    title: "الجامعات | UniShare",
    description:
      "تصفح الجامعات المدرجة في UniShare واكتشف المساحات الأكاديمية المرتبطة بها.",
  },
  {
    pattern: /^\/faculties\/?$/,
    title: "الكليات | UniShare",
    description:
      "استكشف الكليات والمسارات الأكاديمية المتاحة في UniShare.",
  },
  {
    pattern: /^\/departments\/?$/,
    title: "الأقسام الأكاديمية | UniShare",
    description:
      "تصفح الأقسام الأكاديمية المنظمة ضمن الدليل الجامعي في UniShare.",
  },
  {
    pattern: /^\/countries\/[^/]+\/?$/,
    title: "تفاصيل الدولة | UniShare",
    description:
      "معلومات عن الدولة والبيئة الجامعية المرتبطة بها في دليل UniShare.",
  },
  {
    pattern: /^\/universities\/[^/]+\/?$/,
    title: "الجامعة والفضاء الأكاديمي | UniShare",
    description:
      "استكشف معلومات الجامعة وكلياتها ومساحاتها الأكاديمية المتاحة في UniShare.",
  },
  {
    pattern: /^\/faculties\/[^/]+\/specialties\/?$/,
    title: "فضاء الكلية والتخصصات | UniShare",
    description:
      "استكشف التخصصات والأقسام المرتبطة بالكلية ضمن الدليل الأكاديمي في UniShare.",
  },
  {
    pattern: /^\/departments\/[^/]+\/?$/,
    title: "تفاصيل القسم الأكاديمي | UniShare",
    description:
      "معلومات القسم الأكاديمي والمسارات المرتبطة به في UniShare.",
  },
  {
    pattern: /^\/levels\/[^/]+\/semesters\/?$/,
    title: "المستوى والسداسيات | UniShare",
    description:
      "استكشف السداسيات والمواد المرتبطة بالمستوى الدراسي في UniShare.",
  },
  {
    pattern: /^\/semesters\/[^/]+\/?$/,
    title: "الفضاء الدراسي | UniShare",
    description:
      "تصفح المواد والمحتوى الأكاديمي المرتبط بهذا السداسي في UniShare.",
  },
  {
    pattern: /^\/subjects\/[^/]+\/lessons\/?$/,
    title: "الدروس الأكاديمية | UniShare",
    description:
      "تصفح الدروس والموارد الأكاديمية المتاحة للمقياس في UniShare.",
  },
  {
    pattern: /^\/lessons\/[^/]+\/?$/,
    title: "محتوى الدرس الأكاديمي | UniShare",
    description:
      "اقرأ محتوى الدرس الأكاديمي المتاح عبر UniShare.",
  },
];

const NON_INDEXABLE_ROUTES = [
  /^\/login\/?$/,
  /^\/register\/?$/,
  /^\/forgot-password\/?$/,
  /^\/reset-password\/?$/,
  /^\/complete-profile\/?$/,
  /^\/volunteer\/apply\/?$/,
  /^\/admin(?:\/.*)?$/,
  /^\/dashboard\/?$/,
  /^\/profile(?:\/.*)?$/,
  /^\/messages(?:\/.*)?$/,
  /^\/group-chats(?:\/.*)?$/,
  /^\/friends\/?$/,
  /^\/people\/?$/,
  /^\/gems\/?$/,
  /^\/posts\/?$/,
];

function getPageMetadata(pathname: string): PageMetadata {
  if (NON_INDEXABLE_ROUTES.some((pattern) => pattern.test(pathname))) {
    return {
      title: "UniShare",
      description: DEFAULT_DESCRIPTION,
      indexable: false,
    };
  }

  const route = PUBLIC_ROUTES.find(({ pattern }) =>
    pattern.test(pathname)
  );

  if (!route) {
    return {
      title: "الصفحة غير موجودة | UniShare",
      description: DEFAULT_DESCRIPTION,
      indexable: false,
    };
  }

  return {
    title: route.title,
    description: route.description,
    indexable: true,
  };
}

function setMeta(
  attribute: "name" | "property",
  key: string,
  content: string
): void {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[${attribute}="${key}"]`
  );

  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }

  element.content = content;
}

function setCanonical(url: string): void {
  let canonical = document.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]'
  );

  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.appendChild(canonical);
  }

  canonical.href = url;
}

export default function SeoManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    const metadata = getPageMetadata(pathname);
    const canonicalPath =
      pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
    const canonicalUrl = `${SITE_URL}${canonicalPath}`;

    document.title = metadata.title;

    setMeta("name", "description", metadata.description);
    setMeta(
      "name",
      "robots",
      metadata.indexable
        ? "index,follow,max-image-preview:large"
        : "noindex,nofollow"
    );

    setMeta("property", "og:type", "website");
    setMeta("property", "og:site_name", "UniShare");
    setMeta("property", "og:locale", "ar_DZ");
    setMeta("property", "og:title", metadata.title);
    setMeta("property", "og:description", metadata.description);
    setMeta("property", "og:url", canonicalUrl);

    setMeta("name", "twitter:card", "summary");
    setMeta("name", "twitter:title", metadata.title);
    setMeta("name", "twitter:description", metadata.description);

    setCanonical(canonicalUrl);

    const existingStructuredData = document.head.querySelector(
      'script[data-unishare-jsonld="website"]'
    );

    if (pathname === "/") {
      const structuredData =
        existingStructuredData ?? document.createElement("script");

      structuredData.setAttribute("type", "application/ld+json");
      structuredData.setAttribute("data-unishare-jsonld", "website");
      structuredData.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "UniShare",
        url: `${SITE_URL}/`,
        description: DEFAULT_DESCRIPTION,
        inLanguage: "ar",
      });

      if (!existingStructuredData) {
        document.head.appendChild(structuredData);
      }
    } else {
      existingStructuredData?.remove();
    }
  }, [pathname]);

  return null;
}
