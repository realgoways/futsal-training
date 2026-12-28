async function unlockSchedule(input, payload) {
  const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', decode(input), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt(
    {name:'AES-GCM', iv:decode(payload.iv)}, key, decode(payload.data)
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

function requestKey(onUnlock) {
  const gate = document.querySelector('#gate');
  const input = document.querySelector('#key');
  const error = document.querySelector('#error');
  gate.hidden = false;
  input.focus();
  gate.onsubmit = async event => {
    event.preventDefault();
    if (!window.crypto?.subtle) {
      error.textContent = 'HTTPS 또는 localhost에서 열어주세요.';
      return;
    }
    let drafts;
    try {
      drafts = await unlockSchedule(input.value.trim(), sealed);
    } catch {
      error.textContent = '일정을 열지 못했습니다. 관리자 키를 확인하세요.';
      input.focus();
      return;
    } finally {
      input.value = '';
    }
    gate.hidden = true;
    onUnlock(drafts);
  };
  document.querySelector('#lock').onclick = () => location.reload();
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });
}
