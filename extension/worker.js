chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'fit-dialogue') return;
  fetch('http://127.0.0.1:4173/api/dialogue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message.facts),
    signal: AbortSignal.timeout(4500)
  }).then(response => response.json()).then(reply, () => reply({}));
  return true;
});
