// 新闻中心：左侧栏目切换 + 文章分页列表 + 文章详情（地址 hash 定位）
//
// 地址格式：
//   #company      公司动态专区第 1 页
//   #company/p2   公司动态专区第 2 页
//   #company/n5   公司动态专区列表中第 5 个位置的文章详情
//
// 展示规则：
//   1. 每个专区的文章按「年份 + 第几周」打乱顺序，同一周内顺序固定，每周一自动更换
//   2. 第 1 篇的日期与主页新闻卡片一致（公司动态 5 天前、行业认知 10 天前、生活感悟 7 天前）
//   3. 往后每篇比前一篇早 10～20 天
//   4. 「下一页」没有终点：一轮文章展示完后，下一轮重新随机打乱继续展示

// 每页显示的文章数
const PAGE_SIZE = 3;

// 各专区第 1 篇文章是几天前，与主页新闻卡片保持一致；未列出的专区用 DEFAULT_LATEST_DAYS_AGO
const LATEST_DAYS_AGO = { company: 5, industry: 10, life: 7 };
const DEFAULT_LATEST_DAYS_AGO = 5;

// 相邻两篇文章的日期间隔（天）
const GAP_MIN_DAYS = 10;
const GAP_MAX_DAYS = 20;

// 页码上限，防止地址里写入过大的页码导致计算过久
const MAX_PAGE = 9999;

// ---------------- 可复现的随机数 ----------------

const hashString = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const seededRandom = (seedText) => {
  let a = hashString(seedText);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffled = (length, seedText) => {
  const random = seededRandom(seedText);
  const order = Array.from({ length }, (_, i) => i);
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
};

// ISO 周：同一周（周一到周日）返回同一个值
const weekKey = (date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${week}`;
};

// 与主页新闻卡片相同的日期格式
const formatDate = (today, daysAgo) => {
  const date = new Date(today);
  date.setDate(date.getDate() - daysAgo);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

// ---------------- 无限文章序列 ----------------

// 返回 at(position)：position 从 0 开始，对应列表中的第 position + 1 篇
const createFeed = (cat, articles, today) => {
  const week = weekKey(today);
  const count = articles.length;
  const rounds = [];
  const daysAgo = [LATEST_DAYS_AGO[cat] ?? DEFAULT_LATEST_DAYS_AGO];

  const roundOrder = (round) => {
    while (rounds.length <= round) {
      const r = rounds.length;
      const order = shuffled(count, `${cat}|${week}|round${r}`);
      // 避免上一轮最后一篇和下一轮第一篇是同一篇
      const prev = rounds[r - 1];
      if (prev && count > 1 && order[0] === prev[count - 1]) {
        [order[0], order[1]] = [order[1], order[0]];
      }
      rounds.push(order);
    }
    return rounds[round];
  };

  const daysAgoAt = (position) => {
    while (daysAgo.length <= position) {
      const i = daysAgo.length;
      const random = seededRandom(`${cat}|${week}|gap${i}`);
      const gap = GAP_MIN_DAYS + Math.floor(random() * (GAP_MAX_DAYS - GAP_MIN_DAYS + 1));
      daysAgo.push(daysAgo[i - 1] + gap);
    }
    return daysAgo[position];
  };

  return (position) => {
    if (!count) return null;
    const article = articles[roundOrder(Math.floor(position / count))[position % count]];
    return { ...article, position, date: formatDate(today, daysAgoAt(position)) };
  };
};

// ---------------- 页面渲染 ----------------

const parseHash = () => {
  const m = location.hash.slice(1).match(/^([a-z]+)(?:\/(?:p(\d+)|n(\d+)))?$/);
  if (!m) return null;
  return {
    cat: m[1],
    page: m[2] ? Number(m[2]) : 1,
    position: m[3] ? Number(m[3]) - 1 : null,
  };
};

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const articleItem = (cat, article) => {
  const link = el(
    "a",
    "flex items-start justify-between gap-2 lg:gap-6 bg-white border border-primary/20 rounded-2xl lg:rounded-[40px] px-3 py-3 lg:px-10 lg:py-8 text-primary hover:text-primary hover:bg-accent-secondary transition-all"
  );
  link.href = `#${cat}/n${article.position + 1}`;
  const text = el("div", "min-w-0");
  text.append(
    el("h4", "text-sm lg:text-4xl font-bold text-primary leading-snug", article.title),
    el("p", "text-xs lg:text-2xl text-gray-400 mt-1 lg:mt-3", article.date),
    el("p", "text-xs lg:text-3xl text-gray-500 leading-snug mt-1 lg:mt-3", article.summary)
  );
  const arrow = el(
    "span",
    "flex-shrink-0 w-6 h-6 lg:w-[52px] lg:h-[52px] rounded-full bg-accent-secondary flex items-center justify-center"
  );
  arrow.append(el("i", "ri-arrow-right-s-line text-base lg:text-3xl text-primary leading-none"));
  link.append(text, arrow);
  return link;
};

const renderPager = (pager, cat, current) => {
  pager.replaceChildren();
  pager.classList.remove("hidden");

  const base =
    "inline-flex items-center justify-center gap-1 lg:gap-3 h-9 lg:h-[80px] px-4 lg:px-12 rounded-full border text-sm lg:text-3xl font-bold transition-all";
  const enabled = "bg-white border-primary/20 text-primary hover:text-primary hover:bg-accent-secondary";
  const disabled = "bg-white border-primary/10 text-gray-300 cursor-not-allowed";

  const step = (page, isEnabled, icon, label, iconFirst) => {
    const node = el(isEnabled ? "a" : "span", `${base} ${isEnabled ? enabled : disabled}`);
    if (isEnabled) node.href = `#${cat}/p${page}`;
    else node.setAttribute("aria-disabled", "true");
    const i = el("i", `${icon} text-base lg:text-4xl leading-none`);
    const span = el("span", "", label);
    node.append(...(iconFirst ? [i, span] : [span, i]));
    return node;
  };

  const row = el("div", "flex items-center justify-center gap-3 lg:gap-10");
  row.append(
    step(current - 1, current > 1, "ri-arrow-left-s-line", "上一页", true),
    step(current + 1, current < MAX_PAGE, "ri-arrow-right-s-line", "下一页", false)
  );
  pager.append(row);
};

const renderDetail = (panel, cat, article) => {
  const catName = panel.querySelector(".news-panel__banner h3")?.textContent || "";

  const back = el(
    "a",
    "inline-flex items-center gap-1 lg:gap-3 rounded-full bg-accent-secondary px-3 py-1.5 lg:px-8 lg:py-4 text-sm lg:text-3xl font-bold text-primary hover:text-primary hover:bg-white transition-all"
  );
  back.href = `#${cat}/p${Math.floor(article.position / PAGE_SIZE) + 1}`;
  back.append(el("i", "ri-arrow-left-s-line text-base lg:text-4xl leading-none"), el("span", "", "返回目录"));

  const body = el(
    "div",
    "text-sm lg:text-3xl text-secondary leading-relaxed mt-3 lg:mt-8 pt-3 lg:pt-8 border-t border-primary/10 space-y-3 lg:space-y-6"
  );
  (article.content || []).forEach((text) => body.append(el("p", "", text)));

  const card = el("article", "bg-white border border-primary/20 rounded-2xl lg:rounded-[40px] px-4 py-4 lg:px-14 lg:py-12");
  card.append(
    back,
    el("h3", "text-lg lg:text-5xl font-bold text-primary leading-snug mt-3 lg:mt-8", article.title),
    el("p", "text-xs lg:text-2xl text-gray-400 mt-1 lg:mt-4", `${catName}　${article.date}`),
    body
  );
  panel.querySelector(".news-panel__detail").replaceChildren(card);
};

export async function initNewsTabs() {
  const tabs = document.querySelectorAll("#news-tabs .news-tab");
  const panels = document.querySelectorAll(".news-panel");
  const section = document.getElementById("news-center");
  if (!tabs.length || !section) return;

  // 文章数据只有新闻中心页需要，单独加载，不影响其他子页面
  const { NEWS } = await import("../data/news.js");
  const tabIds = [...tabs].map((tab) => tab.dataset.tab);

  // 以页面打开时的日期为准，避免跨过零点时同一页面前后日期不一致
  const today = new Date();
  const feeds = Object.fromEntries(tabIds.map((id) => [id, createFeed(id, NEWS[id] || [], today)]));

  const render = () => {
    const route = parseHash();
    const cat = route && tabIds.includes(route.cat) ? route.cat : tabIds[0];
    const ownRoute = route && route.cat === cat ? route : null;

    tabs.forEach((tab) => {
      const isActive = tab.dataset.tab === cat;
      tab.classList.toggle("news-tab--active", isActive);
      tab.setAttribute("aria-selected", isActive);
    });
    panels.forEach((panel) => panel.classList.toggle("hidden", panel.dataset.panel !== cat));

    const panel = [...panels].find((p) => p.dataset.panel === cat);
    if (!panel) return;
    const at = feeds[cat];

    const position = ownRoute ? ownRoute.position : null;
    const isDetail = position !== null && position >= 0 && position < MAX_PAGE * PAGE_SIZE && Boolean(at(0));

    panel.querySelector(".news-panel__banner")?.classList.toggle("hidden", isDetail);
    panel.querySelector(".news-panel__list").classList.toggle("hidden", isDetail);
    panel.querySelector(".news-panel__detail").classList.toggle("hidden", !isDetail);

    if (isDetail) {
      panel.querySelector(".news-panel__pager").classList.add("hidden");
      renderDetail(panel, cat, at(position));
      return;
    }

    const page = Math.min(Math.max(ownRoute ? ownRoute.page : 1, 1), MAX_PAGE);
    const items = [];
    for (let i = (page - 1) * PAGE_SIZE; i < page * PAGE_SIZE; i++) {
      const article = at(i);
      if (article) items.push(articleItem(cat, article));
    }
    panel.querySelector(".news-panel__list").replaceChildren(...items);
    if (items.length) renderPager(panel.querySelector(".news-panel__pager"), cat, page);
    else panel.querySelector(".news-panel__pager").classList.add("hidden");
  };

  // 定位到新闻栏目，并避开顶部固定导航栏
  const scrollToNews = () => {
    const header = document.querySelector("header.sticky");
    const offset = (header ? header.offsetHeight : 0) + 10;
    window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY - offset);
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = `#${tab.dataset.tab}`;
      if (location.hash === target) render();
      else location.hash = target;
    });
  });

  // 翻页、切换栏目时保持当前滚动位置；
  // 打开文章详情时定位到新闻栏目顶部，返回目录时回到打开详情前的位置
  const isDetailRoute = (route) => Boolean(route && route.position !== null);
  let lastRoute = parseHash();
  let listScrollY = null;

  window.addEventListener("hashchange", () => {
    const route = parseHash();
    const enteringDetail = isDetailRoute(route) && !isDetailRoute(lastRoute);
    const leavingDetail = !isDetailRoute(route) && isDetailRoute(lastRoute);
    if (enteringDetail) listScrollY = window.scrollY;
    const keepY = window.scrollY;

    render();

    if (isDetailRoute(route)) {
      scrollToNews();
    } else if (leavingDetail && listScrollY !== null) {
      window.scrollTo(0, listScrollY);
      listScrollY = null;
    } else {
      window.scrollTo(0, keepY);
    }
    lastRoute = route;
  });

  render();

  // 从主页新闻卡片或分享链接进入时，等图片加载完再定位到新闻栏目
  if (parseHash()) {
    if (document.readyState === "complete") scrollToNews();
    else window.addEventListener("load", scrollToNews, { once: true });
  }
}
