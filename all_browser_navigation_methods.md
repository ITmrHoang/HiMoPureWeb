# Tổng Hợp Tất Cả Cách Trình Duyệt Mở / Chuyển Trang

> Tất cả ví dụ đều navigate đến `https://github.com/itmrhoang`

---

## PHẦN A — FRONTEND (JavaScript + HTML)

---

### 1. `window.open()` — Mở tab mới

**Hành vi**: Mở URL trong **tab mới** (hoặc popup tùy tham số).

```js
// Mở tab mới
window.open('https://github.com/itmrhoang', '_blank');

// Mở trong tab hiện tại
window.open('https://github.com/itmrhoang', '_self');

// Mở popup với kích thước cố định
window.open('https://github.com/itmrhoang', 'popup', 'width=800,height=600');

// Mở và giữ reference để đóng sau
const newTab = window.open('https://github.com/itmrhoang', '_blank');
setTimeout(() => newTab.close(), 5000); // đóng sau 5s
```

> ⚠️ Trình duyệt **chặn popup** nếu `window.open()` KHÔNG được gọi từ user gesture (click, keypress). Nếu gọi từ `setTimeout`, `fetch callback`... sẽ bị block.

---

### 2. `window.location` — Redirect trang hiện tại

**Hành vi**: Thay thế trang hiện tại, **không mở tab mới**.

```js
// Cách 1: gán trực tiếp
window.location = 'https://github.com/itmrhoang';

// Cách 2: qua .href
window.location.href = 'https://github.com/itmrhoang';

// Cách 3: assign() — giống .href, CÓ lưu history (nút Back hoạt động)
window.location.assign('https://github.com/itmrhoang');

// Cách 4: replace() — KHÔNG lưu history (nút Back không quay lại được)
window.location.replace('https://github.com/itmrhoang');
```

**Khác biệt**:
| Cách | Lưu History? | Nút Back? |
|---|---|---|
| `.href` / `assign()` | ✅ | ✅ Quay lại được |
| `.replace()` | ❌ | ❌ Không quay lại |

---

### 3. `document.location` — Alias của `window.location`

```js
document.location = 'https://github.com/itmrhoang';
document.location.href = 'https://github.com/itmrhoang';
document.location.assign('https://github.com/itmrhoang');
document.location.replace('https://github.com/itmrhoang');
```

Hoạt động **100% giống** `window.location`.

---

### 4. `<a>` tag — Click link

**Hành vi**: Mở tab mới hoặc chuyển trang tùy `target`.

```html
<!-- Chuyển trang hiện tại -->
<a href="https://github.com/itmrhoang">GitHub itmrhoang</a>

<!-- Mở tab mới -->
<a href="https://github.com/itmrhoang" target="_blank" rel="noopener noreferrer">
  Mở tab mới
</a>
```

**Tạo link ảo bằng JS rồi tự click** (trick phổ biến ở quảng cáo):

```js
const a = document.createElement('a');
a.href = 'https://github.com/itmrhoang';
a.target = '_blank';
document.body.appendChild(a);
a.click();
a.remove();
```

---

### 5. `<form>` submit — Chuyển trang qua form

```html
<!-- Submit GET → chuyển trang hiện tại -->
<form action="https://github.com/itmrhoang" method="GET">
  <button type="submit">Go to GitHub</button>
</form>

<!-- Submit → mở tab mới -->
<form action="https://github.com/itmrhoang" method="GET" target="_blank">
  <button type="submit">Mở tab mới</button>
</form>
```

**Tạo form ảo bằng JS rồi tự submit**:

```js
const form = document.createElement('form');
form.action = 'https://github.com/itmrhoang';
form.target = '_blank';
document.body.appendChild(form);
form.submit();
form.remove();
```

---

### 6. `<base target="_blank">` — Tất cả link mở tab mới

```html
<head>
  <base target="_blank">
</head>
<body>
  <!-- TẤT CẢ link dưới đây đều mở tab mới, không cần target="_blank" -->
  <a href="https://github.com/itmrhoang">Link 1</a>
  <a href="https://github.com/itmrhoang">Link 2</a>
</body>
```

---

### 7. `<meta http-equiv="refresh">` — Auto redirect

**Hành vi**: Trình duyệt tự chuyển trang sau N giây. Trong tab hiện tại.

```html
<!-- Redirect ngay lập tức -->
<meta http-equiv="refresh" content="0; url=https://github.com/itmrhoang">

<!-- Redirect sau 5 giây -->
<meta http-equiv="refresh" content="5; url=https://github.com/itmrhoang">
```

**Inject bằng JS**:

```js
const meta = document.createElement('meta');
meta.httpEquiv = 'refresh';
meta.content = '0; url=https://github.com/itmrhoang';
document.head.appendChild(meta);
```

---

### 8. `<iframe>` — Nhúng trang trong trang

**Hành vi**: **Không mở tab mới, không redirect**. Hiển thị trang khác bên trong trang hiện tại.

```html
<iframe src="https://github.com/itmrhoang" width="100%" height="600"></iframe>
```

> ⚠️ GitHub chặn iframe (header `X-Frame-Options: DENY`), nên ví dụ này sẽ bị block. Nhưng cơ chế là vậy.

**Nguy hiểm**: JS trong iframe có thể cố redirect trang cha:

```js
// Code BÊN TRONG iframe cố thay đổi trang cha
window.top.location = 'https://github.com/itmrhoang';
// → Bị chặn bởi Same-Origin Policy nếu khác origin
```

---

### 9. `<object>` và `<embed>` — Nhúng nội dung

**Hành vi**: Giống iframe — **nhúng inline**, không redirect, không mở tab.

```html
<!-- object: nhúng trang HTML -->
<object data="https://github.com/itmrhoang" type="text/html" width="100%" height="600">
  <p>Không load được. <a href="https://github.com/itmrhoang">Click đây</a></p>
</object>

<!-- embed -->
<embed src="https://github.com/itmrhoang" type="text/html" width="100%" height="600">
```

---

### 10. `setTimeout` / `setInterval` + redirect — Delay redirect

```js
// Redirect sau 3 giây
setTimeout(() => {
  window.location.href = 'https://github.com/itmrhoang';
}, 3000);

// Kiểm tra điều kiện mỗi giây, redirect khi thỏa
const check = setInterval(() => {
  if (document.hidden) { // khi user rời tab
    clearInterval(check);
    window.location.href = 'https://github.com/itmrhoang';
  }
}, 1000);
```

---

### 11. `eval()` chứa redirect — Obfuscated

```js
// Ẩn redirect trong eval (quảng cáo hay dùng)
eval("window.location.href = 'https://github.com/itmrhoang'");

// Encoded
eval(atob('d2luZG93LmxvY2F0aW9uLmhyZWYgPSAnaHR0cHM6Ly9naXRodWIuY29tL2l0bXJob2FuZyc='));
// Base64 decode = "window.location.href = 'https://github.com/itmrhoang'"
```

---

### 12. `document.write()` — Inject redirect

```js
document.write('<meta http-equiv="refresh" content="0; url=https://github.com/itmrhoang">');

// Hoặc viết cả trang mới
document.write(`
  <html><head>
    <meta http-equiv="refresh" content="0; url=https://github.com/itmrhoang">
  </head></html>
`);
```

---

### 13. `history.pushState` / `replaceState` — Thay đổi URL giả

**Hành vi**: Thay đổi URL trên thanh address **NHƯNG KHÔNG load trang mới**. Dùng để lừa user nghĩ đang ở trang khác.

```js
// Thay đổi URL hiển thị (chỉ hoạt động cùng origin)
history.pushState({}, '', '/itmrhoang');
history.replaceState({}, '', '/fake-github-page');

// Không thể đổi sang domain khác:
// history.pushState({}, '', 'https://github.com/itmrhoang'); → LỖI
```

> Chỉ hoạt động **cùng origin**. Không thể giả URL cross-origin.

---

### 14. Blob URL + `window.open`

```js
const html = `<html><body>
  <script>window.location = 'https://github.com/itmrhoang'<\/script>
</body></html>`;

const blob = new Blob([html], { type: 'text/html' });
const blobUrl = URL.createObjectURL(blob);
window.open(blobUrl, '_blank');
// Mở tab mới với blob → blob tự redirect đến github
```

---

### 15. `data:` URI

```js
window.open(
  "data:text/html,<script>window.location='https://github.com/itmrhoang'</script>",
  '_blank'
);
```

> ⚠️ Nhiều trình duyệt hiện đại đã chặn `data:` URI trong top-level navigation.

---

### 16. Event Hijacking — Click/Touch mở trang

```js
// Click vào bất kỳ đâu trên trang → mở tab mới
document.addEventListener('click', () => {
  window.open('https://github.com/itmrhoang', '_blank');
}, { once: true }); // once: chỉ trigger 1 lần

// Mousedown (trigger sớm hơn click, bypass một số blocker)
document.addEventListener('mousedown', () => {
  window.open('https://github.com/itmrhoang', '_blank');
}, { once: true });

// Mobile: touchstart
document.addEventListener('touchstart', () => {
  window.open('https://github.com/itmrhoang', '_blank');
}, { once: true });
```

---

### 17. CSS Overlay Trick — Link vô hình phủ toàn trang

```html
<style>
  .overlay-link {
    position: fixed;
    top: 0; left: 0;
    width: 100vw; height: 100vh;
    z-index: 99999;
    opacity: 0; /* vô hình */
    cursor: default; /* giấu cursor pointer */
  }
</style>
<a href="https://github.com/itmrhoang" target="_blank" class="overlay-link"></a>
<!-- User click vào bất kỳ đâu → đều click vào link này -->
```

---

## PHẦN B — BACKEND (Node.js)

---

### 18. HTTP `Location` Header (301/302) — Server redirect

**Hành vi**: Trình duyệt nhận response 3xx → **tự động chuyển trang ngay**, không mở tab mới.

**Native Node.js**:

```js
const http = require('http');

http.createServer((req, res) => {
  if (req.url === '/redirect-302') {
    // 302 Found — redirect tạm thời
    res.writeHead(302, { 'Location': 'https://github.com/itmrhoang' });
    res.end();
    return;
  }
  if (req.url === '/redirect-301') {
    // 301 Moved Permanently — redirect vĩnh viễn (browser cache)
    res.writeHead(301, { 'Location': 'https://github.com/itmrhoang' });
    res.end();
    return;
  }
  if (req.url === '/redirect-307') {
    // 307 — giữ nguyên method (POST vẫn là POST)
    res.writeHead(307, { 'Location': 'https://github.com/itmrhoang' });
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Home. Try /redirect-301 or /redirect-302');
}).listen(3000, () => console.log('http://localhost:3000'));
```

**Express**:

```js
const express = require('express');
const app = express();

app.get('/go', (req, res) => res.redirect('https://github.com/itmrhoang'));
app.get('/go-permanent', (req, res) => res.redirect(301, 'https://github.com/itmrhoang'));

app.listen(3000);
```

---

### 19. HTTP `Refresh` Header — Redirect có delay

**Hành vi**: Server trả về 200 OK + body bình thường, nhưng kèm header `Refresh`. Trình duyệt **hiển thị body trước**, rồi **tự chuyển trang sau N giây**.

**Native Node.js**:

```js
const http = require('http');

http.createServer((req, res) => {
  if (req.url === '/refresh-now') {
    // Chuyển ngay (0 giây)
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Refresh': '0; url=https://github.com/itmrhoang'
    });
    res.end('<p>Đang chuyển hướng...</p>');
    return;
  }

  if (req.url === '/refresh-5s') {
    // Chuyển sau 5 giây — user thấy nội dung trước
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Refresh': '5; url=https://github.com/itmrhoang'
    });
    res.end('<h1>Sẽ chuyển đến GitHub sau 5 giây...</h1>');
    return;
  }

  if (req.url === '/auto-reload') {
    // Không có url → trang tự reload mỗi 10s
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Refresh': '10'
    });
    res.end(`<p>Time: ${new Date().toISOString()}</p>`);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Home. Try /refresh-now or /refresh-5s');
}).listen(3000, () => console.log('http://localhost:3000'));
```

**Express**:

```js
app.get('/refresh', (req, res) => {
  res.set('Refresh', '3; url=https://github.com/itmrhoang');
  res.send('<h1>Chuyển đến GitHub sau 3 giây...</h1>');
});
```

---

## PHẦN C — BẢNG SO SÁNH TỔNG HỢP

| # | Phương pháp | Mở tab mới? | Redirect? | Cần user click? | Khó chặn? |
|---|---|---|---|---|---|
| 1 | `window.open()` | ✅ | ❌ | ✅ (nếu không sẽ bị block) | Dễ |
| 2 | `window.location` | ❌ | ✅ | ❌ | Trung bình |
| 3 | `document.location` | ❌ | ✅ | ❌ | Trung bình |
| 4 | `<a>` click | Tùy target | Tùy target | ✅ | Dễ |
| 5 | `<form>` submit | Tùy target | ✅ | ✅ | Dễ |
| 6 | `<base target>` | ✅ (all links) | ❌ | ✅ | Dễ |
| 7 | `<meta refresh>` | ❌ | ✅ | ❌ | Dễ |
| 8 | `<iframe>` | ❌ | ❌ (embed) | ❌ | Trung bình |
| 9 | `<object>` / `<embed>` | ❌ | ❌ (embed) | ❌ | Dễ |
| 10 | `setTimeout` + redirect | ❌ | ✅ | ❌ | Trung bình |
| 11 | `eval()` redirect | ❌/✅ | ✅ | ❌ | Khó |
| 12 | `document.write()` | ❌ | ✅ | ❌ | Trung bình |
| 13 | `history.pushState` | ❌ | ❌ (giả URL) | ❌ | Dễ |
| 14 | Blob URL | ✅ | ✅ | ❌ | Khó |
| 15 | `data:` URI | ✅ | ✅ | ❌ | Trung bình |
| 16 | Event hijacking | ✅ | ❌ | ✅ (bị lừa click) | Trung bình |
| 17 | CSS overlay | ✅ | ❌ | ✅ (bị lừa click) | Dễ |
| 18 | HTTP `Location` 3xx | ❌ | ✅ | ❌ | Trung bình |
| 19 | HTTP `Refresh` header | ❌ | ✅ | ❌ | Dễ |
