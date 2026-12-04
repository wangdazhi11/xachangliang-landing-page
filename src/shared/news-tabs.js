// 新闻中心栏目切换（左侧列表 + 地址 hash 定位）

export function initNewsTabs() {
  const tabs = document.querySelectorAll("#news-tabs .news-tab");
  const panels = document.querySelectorAll(".news-panel");
  if (!tabs.length) return;

  const tabIds = [...tabs].map((tab) => tab.dataset.tab);

  const show = (id) => {
    tabs.forEach((tab) => {
      const active = tab.dataset.tab === id;
      tab.classList.toggle("news-tab--active", active);
      tab.setAttribute("aria-selected", active);
    });
    panels.forEach((panel) => {
      panel.classList.toggle("hidden", panel.dataset.panel !== id);
    });
  };

  const idFromHash = () => {
    const id = location.hash.slice(1);
    return tabIds.includes(id) ? id : null;
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      show(tab.dataset.tab);
      history.replaceState(null, "", `#${tab.dataset.tab}`);
    });
  });

  window.addEventListener("hashchange", () => {
    const id = idFromHash();
    if (id) show(id);
  });

  const initial = idFromHash();
  show(initial || tabIds[0]);

  // 从主页新闻卡片跳转过来时，直接定位到新闻栏目（等图片加载完，并避开顶部导航栏）
  if (initial) {
    const scrollToNews = () => {
      const section = document.getElementById("news-center");
      if (!section) return;
      const header = document.querySelector("header.sticky");
      const offset = (header ? header.offsetHeight : 0) + 10;
      window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY - offset);
    };
    if (document.readyState === "complete") {
      scrollToNews();
    } else {
      window.addEventListener("load", scrollToNews, { once: true });
    }
  }
}
