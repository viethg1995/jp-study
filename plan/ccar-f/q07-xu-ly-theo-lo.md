# Q7: Soát theo lô bằng Batches API

Phần chung: [README.md](README.md). Mục đề thi: 4.5 (Exam Guide tr. 19; câu mẫu 11). Phụ thuộc: [Q6](q06-agent-soat-du-lieu.md), quyết định D1.

## Khi nào dùng

| Việc | API |
|---|---|
| Soát hàng trăm câu, không gấp | Batches: giảm 50% giá |
| Chấm bài cho người học | Gọi thường: người học đang chờ |
| Review PR trước khi merge | Gọi thường |

Phần lớn lô xong dưới 1 giờ nhưng không được bảo đảm; quá 24 giờ thì yêu cầu chưa xong hết hạn. Không chạy tool nhiều lượt trong một yêu cầu được, nên chỉ hợp với bước soát **một lượt**: dữ liệu cần tra phải đưa sẵn vào prompt.

## Cách làm

1. **Thử prompt trên 20 câu** bằng API thường, đạt rồi mới gửi cả lô. Lấy prompt và tiêu chí đã chỉnh ở Q6.
2. Mỗi yêu cầu một câu hoặc một nhóm nhỏ; output theo schema của Q6 qua `output_config.format`.
3. `custom_id` chỉ nhận chữ không dấu, số, `_`, `-`, tối đa 64 ký tự. ID như `c-bai-e01` dùng thẳng được. ID có chữ Nhật (`k-日`) thì không, phải có bảng ánh xạ.
4. Khớp kết quả theo `custom_id`, không theo thứ tự.
5. Với từng kết quả: kiểm tra trạng thái, `stop_reason`, rồi kiểm schema.
6. Chỉ gửi lại mục lỗi hoặc hết hạn. Mục quá dài thì chia nhỏ trước khi gửi lại.

Lưu ID của lô ra file ngay sau khi gửi, để mất kết nối vẫn lấy được kết quả. Kết quả tải được trong 29 ngày.

## Đầu ra

Cùng dạng `_review/` với Q6. Không ghi `data/`, không đổi `review`.

## Xong khi

- Một nguồn còn lại ở Q6 được soát theo lô.
- Ghi vào file này: số mục, số lỗi, thời gian chờ thật, chi phí so với Q6.

## Phân vai

- **User tự làm:** quyết định việc nào gửi theo lô; tính thời điểm gửi; duyệt kết quả.
- **Claude làm:** viết script gửi, nhận, gửi lại mục lỗi; ghi số liệu.

## Tự kiểm tra kiến thức

Ghi câu trả lời vào [kien-thuc.md](kien-thuc.md).

- Cần kết quả trong 30 giờ, mỗi lô có thể mất 24 giờ. Bao lâu phải gửi một lô?
- Sếp muốn chuyển cả review trước merge sang Batches để tiết kiệm. Trả lời thế nào?
