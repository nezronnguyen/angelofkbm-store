# Hướng Dẫn Chạy Website + Bot Discord 24/24 (Không Cần Mở Máy)

Hệ thống **ANGELOFBKM STUDIO** đã được gộp chung **Website (Next.js 15)** + **Bot Discord đầy đủ (50 lệnh slash, `.qr`, `!top`, `.done`, Ticket, Anti-Raid, Logging, SePay Webhook)** vào **1 tiến trình duy nhất (`server.mjs`)** dùng chung cơ sở dữ liệu **Neon PostgreSQL**:

- **Website** dùng schema `public` trên Neon PostgreSQL.
- **Bot Discord** tự động dùng schema `bot` (`?schema=bot`) trên **cùng database Neon PostgreSQL đó** — không đụng bảng, **không cần bật XAMPP trên máy cá nhân**!
- **Webhook SePay** chạy chung trên cùng tên miền public (`/webhooks/sepay`, `/webhooks/sepay-ipn`, `/pay/:orderCode`) — **không cần mở `cloudflared` tunnel trên máy cá nhân**!

> **Lưu ý kỹ thuật quan trọng về Vercel:**  
> Vercel là nền tảng Serverless (tự tắt function sau vài giây khi không có request HTTP), nên **Vercel không thể giữ kết nối WebSocket Gateway 24/7 của Bot Discord**. Để chạy **cả Website + Bot Discord 24/24** giống `wats-studio.onrender.com`, hãy deploy cùng repo GitHub này lên **Render.com** (hoặc **Railway / Koyeb / VPS**). Bản trên Vercel vẫn giữ nguyên hoàn toàn không bị ảnh hưởng.

---

## Cách 1: Deploy Chung Website + Bot 24/24 Lên Render.com (Khuyên Dùng)

1. Đẩy code mới nhất lên GitHub (`git push origin main`).
2. Vào **https://dashboard.render.com** → **New +** → **Blueprint** (hoặc **Web Service**) → chọn repo **`nezronnguyen/angelofkbm-store`**.
3. Nếu chọn **Web Service** thủ công, nhập đúng 3 dòng sau:
   - **Runtime:** `Node` (Node 22)
   - **Build Command:** `npm install && npm run build:unified`
   - **Start Command:** `npm run start:unified`
   - **Health Check Path:** `/api/system-health`
4. Dán các biến môi trường (Environment Variables) vào Render:
   - **Chung cho Web + Bot:**
     - `DATABASE_URL` = *(copy nguyên chuỗi Neon PostgreSQL `postgresql://...` từ Vercel Storage)*
     - `DISCORD_BOT_TOKEN` = *(Token Bot Discord)*
     - `DISCORD_CLIENT_ID` = *(Client ID ứng dụng Discord)*
     - `DISCORD_CLIENT_SECRET` = *(Client Secret OAuth Discord)*
     - `DISCORD_GUILD_ID` = `1584906430740303962`
     - `AUTH_SECRET` = *(chuỗi bí mật đăng nhập)*
     - `NEXTAUTH_URL` = `https://<ten-app>.onrender.com`
     - `NEXT_PUBLIC_SITE_URL` = `https://<ten-app>.onrender.com`
     - `DISCORD_BOT_API_SECRET` = *(chuỗi bí mật đồng bộ)*
     - `BOT_ENABLED` = `true`
     - `AUTO_DEPLOY_COMMANDS` = `true`
   - **Ngân hàng & SePay (từ `.env` của Bot):**
     - `BANK_NAME` = `ACB`, `BANK_BIN` = `970416`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_HOLDER`
     - `PAYMENT_PROVIDER` = `SEPAY`, `PAYMENT_API_KEY`, `PAYMENT_WEBHOOK_SECRET`
     - `SEPAY_ENV` = `production`, `SEPAY_MERCHANT_ID`, `SEPAY_SECRET_KEY`, `SEPAY_IPN_SECRET_KEY`
   - **Kênh log & Ticket của Bot (từ `.env` của Bot):**
     - `PAYMENT_LOG_CHANNEL_ID`, `INVOICE_CHANNEL_ID`, `TICKET_CATEGORY_ID`, `TICKET_LOG_CHANNEL_ID`
5. Bấm **Deploy**!
   - Render sẽ tự tạo bảng `schema=bot` trên Neon, tự đăng ký 50 lệnh slash Discord, bật Bot Online 24/24 và chạy Website song song.
   - Kiểm tra trạng thái sống của cả 2 hệ thống tại:  
     **`https://<ten-app>.onrender.com/api/system-health`**
6. Cập nhật **2 link cố định** (chỉ làm 1 lần duy nhất):
   - **Discord Developer Portal → OAuth2 → Redirects:** thêm `https://<ten-app>.onrender.com/api/auth/callback/discord`
   - **SePay → Webhook URL:** đổi sang **`https://<ten-app>.onrender.com/webhooks/sepay`** (vĩnh viễn, không cần `cloudflared` nữa!).

> **Mẹo nếu dùng gói Render Free:** Đăng ký miễn phí **UptimeRobot** (https://uptimerobot.com) tạo 1 HTTP Monitor ping `https://<ten-app>.onrender.com/api/system-health` mỗi **5 phút** để Render không tự ngủ đông. (Để Bot không bao giờ bị ngắt 1 giây nào, nên chọn gói Render Starter \$7/tháng hoặc Railway \$5/tháng).

---

## Cách 2: Chạy Thử Unified Trên Máy Cá Nhân

```bash
npm run build:unified
npm run start:unified
```
Truy cập `http://localhost:3000/api/system-health` để kiểm tra đồng thời Website + Discord Bot.
