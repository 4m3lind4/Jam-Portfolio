// Jam's chatbot: answers for the phone chat (static/menu-phone.js) from the
// chat worker in chat-worker/. The page only ever talks to that worker; the
// AI key lives there, never here. With no endpoint set, this does nothing and
// the phone keeps its "still in the kitchen" reply.
(function () {
  var box = document.querySelector(".jam-phone");
  var endpoint = box && box.getAttribute("data-chat");
  if (!endpoint) return;

  var MAX_LEN = 500; // the worker refuses longer messages
  var KEEP = 8; // messages of history sent with each question

  window.JamChat = {
    reply: async function (text, history) {
      if (text.length > MAX_LEN) return "That's a lot to read on a phone! Could you ask it in under " + MAX_LEN + " characters?";
      var messages = history.slice(-KEEP).map(function (m) {
        return { role: m.from === "you" ? "user" : "model", text: String(m.text).slice(0, MAX_LEN) };
      });
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 20000);
      try {
        var res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: messages }),
          signal: controller.signal,
        });
        var data = await res.json().catch(function () { return {}; });
        if (data.reply) return data.reply;
        throw new Error("No reply (" + res.status + ")");
      } finally {
        clearTimeout(timer);
      }
    },
  };
})();
