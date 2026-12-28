/* Every story is a static link. Filtering only changes which links are visible. */
(() => {
  const normalize = text => text.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

  for (const edition of document.querySelectorAll(".daily-edition")) {
    const tools = edition.querySelector(".story-tools");
    const input = tools.querySelector("input");
    const topics = Array.from(tools.querySelectorAll("button"));
    const status = edition.querySelector('[role="status"]');
    const clear = edition.querySelector(".story-status button");
    const sections = edition.querySelectorAll(".dated-stories, .edition, .digest");
    const stories = Array.from(edition.querySelectorAll("article[data-beat]"), item => {
      const topic = topics.find(button => button.value === item.dataset.beat);
      const text = [topic.textContent, item.textContent, item.dataset.summary].join(" ");
      return { item, words: normalize(text).split(" ") };
    });
    let beat = "all";

    function filter() {
      const query = normalize(input.value).split(" ").filter(Boolean);
      const active = beat !== "all" || query.length > 0;
      let count = 0;
      for (const button of topics) button.setAttribute("aria-pressed", String(button.value === beat));
      for (const { item, words } of stories) {
        const matches = (beat === "all" || item.dataset.beat === beat) &&
          query.every(term => words.some(word => word.startsWith(term)));
        item.hidden = !matches;
        if (matches) count++;
      }
      for (const section of sections) section.hidden = !section.querySelector("article:not([hidden])");
      edition.classList.toggle("filtered", active);
      clear.hidden = !active && !input.value;
      status.textContent = !count ? "No stories found. Try a different topic or search." :
        active ? count + " of " + stories.length + " stories" : count + " stories";
    }

    for (const button of topics) {
      button.addEventListener("click", () => {
        beat = button.value;
        filter();
      });
    }
    input.addEventListener("input", filter);
    clear.addEventListener("click", () => {
      input.value = "";
      beat = "all";
      filter();
      input.focus();
    });
    filter();
    tools.hidden = false;
  }
})();
