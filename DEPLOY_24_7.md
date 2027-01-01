# Hướng Dẫn Chạy Bot Discord 24/24 Đi Kèm Website `angelofkbm-store.vercel.app`

## Tại Sao Bot Không Chạy Trực Tiếp Bên Trong Vercel?

**Vercel là nền tảng Serverless**: mỗi khi có người truy cập web, Vercel chỉ bật function lên trong vài giây rồi **tự tắt hoàn toàn** để tiết kiệm tài nguyên.  
Trong khi đó, **Bot Discord (`discord.js`)** bắt buộc phải giữ kết nối WebSocket (`Gateway`) mở liên tục 24/24 để:
- Hiển thị trạng thái **Online** trên Discord.
- Lắng nghe lệnh `.qr`, `!top`, `.done`, Ticket, Anti-Raid, Anti-Spam, Auto-Role và 18 kênh Log.

Do đó, giải pháp **chuẩn nhất, miễn phí và ổn định nhất** là **mô hình Song Song (Vercel + Render)**:
- **Website giữ nguyên 100% trên Vercel:** **`https://angelofkbm-store.vercel.app`** (không cần đổi link gửi khách, không cần sửa Discord OAuth Redirect!).
- **Bot Discord + Webhook SePay chạy riêng siêu nhẹ (~70MB RAM) 24/24 trên Render.com** từ chính thư mục `discord-bot/` trong repo GitHub này.
- **Cả 2 dùng chung đúng 1 Database Neon PostgreSQL** (`public` cho Website Vercel, `bot` cho Bot Discord — không cần XAMPP, không cần `cloudflared`, tắt máy tính Bot vẫn chạy 24/24!).

---

## Setup Trong 3 Phút (Giữ Nguyên Link `angelofkbm-store.vercel.app`)

### Bước 1: Mở Render Blueprint (Tự Động Nhận Cấu Hình)
1. Vào **https://dashboard.render.com** (đăng nhập bằng tài khoản GitHub `nezronnguyen`).
2. Bấm **New +** → **Blueprint**.
3. Chọn repo **`nezronnguyen/angelofkbm-store`** → bấm **Connect**.
4. Render sẽ tự đọc file `render.yaml` và tạo dịch vụ **`angelofbkm-discord-bot`** (`Root Directory: discord-bot`, gói **Free — \$0**).

### Bước 2: Dán Biến Môi Trường (Copy Từ Vercel & `.env` Cũ Của Bot)
Điền các biến chưa có giá trị sẵn:
- **`DATABASE_URL`**: copy đúng chuỗi Neon PostgreSQL (`postgresql://...`) từ **Vercel → Settings → Environment Variables**.
- **`DISCORD_BOT_TOKEN`**: Token Bot Discord của bạn.
- **`DISCORD_CLIENT_ID`**: Client ID ứng dụng Discord.
- **`STORE_WEBSITE_API_KEY`**: copy từ biến `DISCORD_BOT_API_SECRET` trên Vercel.
- **Thông tin Ngân hàng & SePay** *(copy từ file `.env` trong folder bot cũ)*:
  - `BANK_ACCOUNT_NUMBER`
  - `PAYMENT_API_KEY`, `PAYMENT_WEBHOOK_SECRET`
  - `SEPAY_MERCHANT_ID`, `SEPAY_SECRET_KEY`, `SEPAY_IPN_SECRET_KEY`
- **ID Kênh Discord** *(copy từ file `.env` trong folder bot cũ)*:
  - `PAYMENT_LOG_CHANNEL_ID`, `INVOICE_CHANNEL_ID`, `TICKET_CATEGORY_ID`, `TICKET_LOG_CHANNEL_ID`

Bấm **Apply / Deploy**! Chỉ mất khoảng **30 giây**, Bot sẽ:
- Tự tạo bảng `schema=bot` trên Neon PostgreSQL.
- Tự đăng ký 50 lệnh slash vào server Discord.
- Hiện **Online 24/24** trên Discord với mọi nút/link trỏ về **`https://angelofkbm-store.vercel.app`**!

### Bước 3: Giữ Bot Thức 24/24 Miễn Phí + Đổi Link SePay Vĩnh Viễn
Sau khi Render cấp tên miền dạng `https://angelofbkm-discord-bot.onrender.com`:
1. Kiểm tra Bot sống tại: **`https://angelofbkm-discord-bot.onrender.com/health`** (hiện `"botOnline": true`).
2. **Đổi Webhook SePay 1 lần duy nhất (bỏ hẳn `cloudflared`):**  
   Vào trang quản trị SePay → Webhook URL → đổi sang:  
   **`https://angelofbkm-discord-bot.onrender.com/webhooks/sepay`**
3. **Giữ Render Free chạy 24/24 không bao giờ ngủ (Miễn phí 0đ):**  
   - Đăng ký miễn phí tại **https://uptimerobot.com**
   - Bấm **Add New Monitor** → loại **HTTP(s)** → URL: **`https://angelofbkm-discord-bot.onrender.com/health`** → Interval: **5 minutes** → Save.
   - *(Nếu muốn chuyên nghiệp 100% không phụ thuộc ping, nâng gói Render từ Free lên Starter \$7/tháng).*

---

## (Tuỳ Chọn) Nếu Sau Này Muốn Chạy Cả Website + Bot Chung Trên 1 VPS / Docker
Repo vẫn giữ sẵn `server.mjs` và `Dockerfile` ở thư mục gốc:
```bash
npm run build:unified
npm run start:unified
```
