import Swiper from 'swiper';
import { Autoplay } from 'swiper/modules';
import { initNav } from './shared/nav.js';
import { initHeroCarousel } from './shared/hero-carousel.js';
import { initSidebar } from './shared/sidebar.js';
import { initScrollReveal } from './shared/scroll-reveal.js';
import { copyPhone } from './shared/copy-phone.js';

// 绑定全局函数
window.copyPhone = copyPhone;

// 初始化共享模块
initNav();
initHeroCarousel();
initSidebar();
initScrollReveal();

// swiper - 团队成员轮播（仅主页）
const swiperEl = document.querySelector(".testimonial__slider");
if (swiperEl) {
  // 成员只有3张时，电脑端一屏3张会被锁定无法轮播，复制一份保证可循环
  const swiperWrapper = swiperEl.querySelector(".swiper-wrapper");
  const originalSlides = [...swiperWrapper.children];
  if (originalSlides.length < 6) {
    originalSlides.forEach((slide) => swiperWrapper.appendChild(slide.cloneNode(true)));
  }

  const swiper = new Swiper(swiperEl, {
    loop: true,
    modules: [Autoplay],
    autoplay: {
      delay: 500,
      disableOnInteraction: true,
      reverseDirection: false,
      stopOnLastSlide: false,
    },
    freeMode: {
      enabled: true,
      sticky: false,
    },
    speed: 4000,
    simulateTouch: true,
    allowTouchMove: true,
    pagination: {
      el: ".swiper-pagination",
      clickable: true,
    },
    slidesPerView: 3,
    spaceBetween: 20,
    breakpoints: {
      320: {
        slidesPerView: 2,
        spaceBetween: 10,
      },
      960: {
        slidesPerView: 2,
      },
      1200: {
        slidesPerView: 3,
      },
    },
  });

  // 用户交互后5秒恢复自动播放
  let autoplayTimer = null;
  const swiperContainer = swiperEl;
  const resumeAutoplay = () => {
    clearTimeout(autoplayTimer);
    autoplayTimer = setTimeout(() => {
      swiper.autoplay.start();
    }, 2000);
  };
  swiperContainer.addEventListener("touchend", resumeAutoplay);
  swiperContainer.addEventListener("mouseup", resumeAutoplay);
  swiper.on("slideChange", resumeAutoplay);
}

// swiper - 新闻中心专区轮播（仅主页）：每隔几秒切换一张，进度条显示当前位置
const newsSliderEl = document.querySelector(".news__slider");
if (newsSliderEl) {
  const newsSection = newsSliderEl.closest("section");
  const progress = newsSection.querySelector(".news__progress");
  const newsWrapper = newsSliderEl.querySelector(".swiper-wrapper");
  const total = newsWrapper.children.length;
  // 一屏显示 3 张，循环播放至少需要 6 张，不足时复制一份
  if (total < 6) {
    [...newsWrapper.children].forEach((slide) => newsWrapper.appendChild(slide.cloneNode(true)));
  }

  const newsSwiper = new Swiper(newsSliderEl, {
    modules: [Autoplay],
    loop: true,
    speed: 1500,
    slidesPerView: 3,
    spaceBetween: 6,
    autoplay: {
      delay: 5000,
      disableOnInteraction: false,
      pauseOnMouseEnter: true,
    },
    breakpoints: {
      960: {
        spaceBetween: 16,
      },
    },
  });

  const updateProgress = () => {
    progress.style.width = `${(((newsSwiper.realIndex % total) + 1) / total) * 100}%`;
  };
  newsSwiper.on("slideChange", updateProgress);
  updateProgress();
}
