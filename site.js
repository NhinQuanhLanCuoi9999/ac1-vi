(() => {
  const root = document.documentElement;
  const bar = document.querySelector(".topbar");
  const menu = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".navigation");
  const sections = [...nav.querySelectorAll("a")].map(link => ({
    link, target: document.querySelector(link.hash)
  }));

  menu.hidden = false;
  function setMenu(open) {
    bar.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Đóng menu" : "Mở menu");
  }
  menu.addEventListener("click", event => {
    const opening = !bar.classList.contains("open");
    setMenu(opening);
    if (opening && event.detail === 0) sections[0].link.focus();
  });
  document.addEventListener("click", e => {
    if (!bar.contains(e.target) || e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("focusin", e => { if (!bar.contains(e.target)) setMenu(false); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && bar.classList.contains("open")) {
      setMenu(false);
      menu.focus();
    }
  });

  let currentSection;
  function followScroll() {
    const end = window.innerHeight + window.scrollY >= root.scrollHeight - 3;
    let active = sections[0];
    for (const section of sections) {
      if (end || section.target.getBoundingClientRect().top <= innerHeight * .35) active = section;
    }
    root.classList.toggle("scrolled", window.scrollY > 20);
    if (active === currentSection) return;
    currentSection?.link.removeAttribute("aria-current");
    active.link.setAttribute("aria-current", "location");
    currentSection = active;
  }
  window.addEventListener("scroll", followScroll, { passive: true });
  window.addEventListener("resize", followScroll);
  document.fonts.ready.then(followScroll);
  followScroll();

  const motes = document.querySelector(".motes");
  for (let i = 0; i < 38; i++) {
    const mote = document.createElement("i");
    mote.style.cssText = "left:" + (Math.random() * 64) + "%;top:" + (Math.random() * 98 + 5)
      + "%;animation-delay:-" + (Math.random() * 16) + "s;animation-duration:" + (7 + Math.random() * 9) + "s";
    motes.append(mote);
  }

  // One position drives the full-size view, thumbnail strip and story text.
  const gallery = document.querySelector(".gallery");
  const photos = [...gallery.querySelectorAll(".scene")];
  const thumbs = [...gallery.querySelectorAll(".filmstrip a")];
  const stories = [...gallery.querySelectorAll("article")];
  const viewer = document.querySelector(".lightbox");
  const zoom = viewer.querySelector("img");
  const stage = viewer.querySelector(".lightbox-stage");
  const magnify = viewer.querySelector(".magnify");
  function setZoom(enlarge, x = .5, y = .5) {
    viewer.classList.toggle("magnified", enlarge);
    magnify.setAttribute("aria-pressed", String(enlarge));
    magnify.title = enlarge ? "Thu nhỏ" : "Phóng to chi tiết";
    if (enlarge) {
      stage.scrollLeft = Math.round(stage.scrollWidth * x - stage.clientWidth / 2);
      stage.scrollTop = Math.round(stage.scrollHeight * y - stage.clientHeight / 2);
      stage.focus({ preventScroll: true });
    }
  }
  magnify.addEventListener("click", () => setZoom(!viewer.classList.contains("magnified")));
  zoom.addEventListener("click", e => {
    setZoom(!viewer.classList.contains("magnified"), e.offsetX / zoom.width, e.offsetY / zoom.height);
  });
  const title = viewer.querySelector("#lightbox-title");
  let index = 0;
  // Keep all captions in one grid cell so the arrows never move between slides.
  stories.forEach((story, i) => {
    story.hidden = false;
    story.setAttribute("aria-hidden", String(i !== index));
  });
  function display(position) {
    index = (position + photos.length) % photos.length;
    photos.forEach((photo, i) => {
      photo.hidden = i !== index;
      stories[i].setAttribute("aria-hidden", String(i !== index));
      if (i === index) thumbs[i].setAttribute("aria-current", "true");
      else thumbs[i].removeAttribute("aria-current");
    });
    gallery.classList.add("changed");
    document.querySelectorAll("[data-index]").forEach(n => {
      n.textContent = String(index + 1).padStart(2, "0");
    });
    if (viewer.open) {
      setZoom(false);
      zoom.src = photos[index].href;
      zoom.alt = photos[index].querySelector("img").alt;
      title.textContent = stories[index].querySelector("h2").textContent;
    }
  }
  gallery.querySelector(".gallery-controls").hidden = false;
  thumbs.forEach((thumb, i) => thumb.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    display(i);
  }));
  photos.forEach((photo, i) => {
    photo.setAttribute("aria-label", "Phóng to ảnh " + stories[i].querySelector("h2").textContent);
    photo.addEventListener("click", e => {
      if (!viewer.showModal || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      viewer.showModal();
      display(i);
    });
  });
  document.querySelectorAll("[data-step]").forEach(button => {
    button.addEventListener("click", () => display(index + Number(button.dataset.step)));
  });
  viewer.querySelector(".close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", e => {
    if (e.target === viewer || e.target.classList.contains("lightbox-stage")) viewer.close();
  });
  viewer.addEventListener("close", () => photos[index].focus({preventScroll:true}));
  for (const group of [gallery, viewer]) {
    group.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.target === stage && viewer.classList.contains("magnified")) return;
      event.preventDefault();
      display(index + (event.key === "ArrowRight" ? 1 : -1));
      if (thumbs.includes(event.target)) thumbs[index].focus({preventScroll:true});
      if (photos.includes(event.target)) photos[index].focus({preventScroll:true});
    });
  }
  for (const area of [gallery.querySelector(".screen"), zoom]) {
    let start;
    area.addEventListener("touchstart", e => {
      const panning = area === zoom && viewer.classList.contains("magnified");
      start = !panning && e.touches.length === 1 ? e.touches[0] : null;
    }, {passive:true});
    area.addEventListener("touchend", e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX;
      const dy = e.changedTouches[0].clientY - start.clientY;
      if (Math.abs(dx) > Math.max(45, 1.7 * Math.abs(dy))) {
        if (e.cancelable) e.preventDefault();
        display(index + (dx > 0 ? -1 : 1));
      }
      start = null;
    }, {passive:false});
  }
})();
