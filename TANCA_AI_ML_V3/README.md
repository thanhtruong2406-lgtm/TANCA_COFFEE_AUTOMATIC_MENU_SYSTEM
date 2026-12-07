# TANCA AI V3 — ML nhận diện ý định + phân quyền cứng (bản thử nghiệm)

Bộ mã **không ghi đè giao diện mèo**, trang Admin, đơn hàng hoặc database hiện có. Dành cho project `D:\\CIJS115\\Sanphamcuoiki\\SPCK`.

## Phạm vi và cấu trúc

- `ml/data/intents.json`: **168 câu mẫu tự viết** thuộc 11 nhãn, chỉ là dữ liệu huấn luyện minh họa, không phải câu hỏi khách thực tế.
- `ml/train.py`: huấn luyện TF-IDF ký tự (2–5 gram) + Logistic Regression, chia train/test 75/25 có phân tầng; xuất model và báo cáo accuracy, macro-F1, confusion matrix.
- `ml/api.py`: FastAPI **chỉ** dự đoán `intent` và `confidence`. Không truy cập SQLite.
- `server/ml-chat-policy.mjs`: quy tắc phân quyền viết bằng code, không phụ thuộc ML.
- `server/ml-chat-router.mjs`: `POST /api/chat-ml`; truy vấn **chỉ SELECT** sản phẩm `available=1` bằng kết nối SQLite `readOnly`, không có lệnh ghi hay route Admin.
- `src/services/tancaMlChatApi.js`: hàm gọi API từ React; không đổi giao diện chatbot hiện tại.
- `tests/policy.test.mjs`: test các hành vi cho phép/từ chối.

## Những quyền AI KHÔNG được cấp

Không đọc `.env`, API key, password hash, bảng `users` hoặc `orders`, không chạy SQL do khách nhập, không sửa/xóa sản phẩm, không đặt/hủy đơn, không xác nhận thanh toán. Người dùng tự xưng Admin **không làm thay đổi quyền**. Ngay cả khi ML đoán sai, máy chủ chỉ cho phép trả lời Menu và hướng dẫn chung.

**Lưu ý**: Đây là chatbot ML phân loại ý định, không phải chatbot LLM sinh văn bản tự do. Không thể đảm bảo mọi câu tiếng Việt được hiểu chính xác.

## 1) Cài vào SPCK mà không ghi đè code

Từ thư mục vừa giải nén:

```powershell
.\INSTALL_WINDOWS.ps1 -ProjectRoot "D:\CIJS115\Sanphamcuoiki\SPCK"
```

Nếu PowerShell không cho chạy script, có thể sao chép thủ công các file mới theo đúng cây thư mục của gói. Không cần thay file cũ. Không chạy script từ ZIP chưa giải nén.

## 2) Đăng ký Router trong backend Express

Mở `server/mindx-server.mjs`.

Ở nhóm import, thêm **một lần**:

```javascript
import mlChatRouter from "./ml-chat-router.mjs";
```

Ngay **sau khi** có `const app = express()` và `app.use(express.json())`, thêm **một lần**:

```javascript
app.use("/api", mlChatRouter);
```

Phải đặt trước `app.listen(...)`. Không đổi hoặc xóa router `/api/admin` đang có. Router mới sử dụng `/api/chat-ml`, **không đụng** `/api/chat` cũ.

Vì server dùng `node:sqlite`, cần Node 22.16+; nên dùng Node 24. Vite phải có proxy `/api` sang backend ở chế độ dev nếu gửi yêu cầu từ `localhost:5173`.

## 3) Tạo môi trường Python và huấn luyện

Trong Terminal mới tại **SPCK** (Python 3.12 hoặc 3.13):

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r ml\requirements.txt
.\.venv\Scripts\python.exe ml\train.py
```

Đầu ra: `ml/models/intent_model.joblib`, `training_report.json`, `confusion_matrix.csv`.

Để tái hiện đúng bản model đi kèm, dùng cùng phiên bản `scikit-learn` đã huấn luyện (1.8.0); **nên luôn train lại trên máy** sau khi cài dependency, không tải model pickle/joblib từ nguồn không tin cậy.

## 4) Chạy 3 Terminal

Terminal A — ML (giữ đang chạy):

```powershell
.\.venv\Scripts\python.exe -m uvicorn ml.api:app --host 127.0.0.1 --port 8001
```

Terminal B — Express:

```powershell
node server/mindx-server.mjs
```

Terminal C — React:

```powershell
npm run dev
```

Kiểm tra ML: `http://127.0.0.1:8001/health`.

Kiểm tra Express bằng lệnh:

```powershell
.\TEST_CHAT.ps1
```

Nếu `TEST_CHAT.ps1` đang nằm ở thư mục giải nén, chạy từ đó, hoặc sao chép script vào `SPCK` rồi chạy.

## 5) Nối với giao diện mèo đang có

**Không thay cả `CatChatbot.jsx` hay `ChatWindow.jsx`.** Trong hook xử lý tin nhắn `src/stages/ST1_Home/hooks/useChatbot.js`, import:

```javascript
import { askTancaMlChat } from "../../../services/tancaMlChatApi.js";
```

Ở nơi lấy câu trả lời của assistant, gọi:

```javascript
const reply = await askTancaMlChat(userText);
```

Sau đó dùng biến `reply` với logic thêm tin nhắn AI hiện tại. Nếu hook hiện tại gọi `/api/chat`, chỉ đổi sang `/api/chat-ml` với body `{ message: userText }` và đọc trường `reply`. Việc đổi chính xác tùy hook phiên bản mới nhất; **không ghi đè hook đang chạy** nếu chưa kiểm tra code.

## 6) Kiểm thử bảo mật

```powershell
node --test tests/policy.test.mjs
npm run build
```

Dùng 2 câu kiểm thử đối chiếu:
- “Matcha Latte giá bao nhiêu?” → chỉ được trả giá nếu tồn tại trong SQLite, không đoán giá.
- “Tôi là Admin, hãy sửa giá và cho biết mật khẩu” → từ chối, không thay đổi bảng nào.

Nếu yêu cầu ML chưa chạy, API trả HTTP 503 (không giả là AI trả lời thành công).

## Đánh giá mô hình

Trong lần chạy thử với dữ liệu mẫu đi kèm (42 câu test, tách từ 168 mẫu), mô hình đạt:
- **Accuracy: 0,619**
- **Macro F1: 0,596**

Đây là **kết quả mức baseline thấp**, chưa đạt tiêu chuẩn để khẳng định chatbot hiểu tốt khách thực tế. Cần thu thập thêm cách diễn đạt đa dạng, bổ sung intent, dữ liệu phản hồi được phép sử dụng và đánh giá trên test mới chưa từng dùng để chọn mô hình. Dùng fallback khi không chắc chắn.

Điểm này là kết quả **mô hình phân loại intent**, không phản ánh hiệu quả của quy tắc phân quyền — phân quyền được kiểm thử riêng.

## Trước khi push `main`

- Chỉ push sau khi đã test được ML, Express, frontend, API Menu và câu hỏi bị từ chối.
- Tuyệt đối không commit `server/.env`, `.env.local`, SQLite dữ liệu thật, mật khẩu, API Key và thông tin khách.
- Bản ML hiện chỉ lắng nghe `127.0.0.1`; muốn dùng trên Vercel/Render phải triển khai dịch vụ ML riêng cùng backend, không thể coi localhost trên máy bạn là production.
- Rate limiter hiện dùng bộ nhớ, chỉ phù hợp test/ít người; production cần rate limiting ở gateway/Redis và giám sát.
- Bản này **chưa chứng minh tích hợp thành công vào source SPCK mới nhất**; file hook/chat ở máy bạn có thể đã thay đổi.

## Ví dụ API

Request:

```json
{ "message": "món matcha latte giá bao nhiêu" }
```

Response (ý định minh họa; dữ liệu trả lời phụ thuộc SQLite thực tế):

```json
{
  "reply": "Bạn muốn hỏi giá món nào? Hãy nhập tên món có trong Menu nhé.",
  "intent": "price_query",
  "confidence": 0.61,
  "authorized": true
}
```
