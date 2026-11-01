import { Category } from '../data/transaction.types';
import { Persona } from '../data/user.store';

// Lời khuyên theo persona x category. Category không có trong bảng (vd HEALTH) thì không
// khuyên cắt giảm — chi cho sức khỏe không nên bị coi là "rò rỉ".

type TipTable = Partial<Record<Category, string>> & { DEFAULT: string; SAVING: string };

export const PERSONA_TIPS: Record<Persona, TipTable> = {
  STUDENT: {
    FOOD: 'Nấu cơm hoặc ăn ở căng tin trường vài bữa mỗi tuần thay vì đặt đồ ăn, mỗi bữa có thể bớt 20-30 nghìn.',
    TRANSPORT: 'Đi xe buýt hoặc xe đạp cho quãng đường quen, chỉ gọi xe công nghệ khi thật cần.',
    SHOPPING: 'Chờ 48 giờ trước khi chốt đơn trên sàn để tránh mua theo cảm hứng.',
    ENTERTAINMENT: 'Tận dụng ưu đãi sinh viên (vé xem phim, gói nhạc) và chia gói gia đình với bạn bè.',
    BILLS: 'Chuyển sang gói cước di động dành cho sinh viên và hủy các gói đăng ký không dùng.',
    HOUSING: 'Nếu tiền trọ chiếm phần lớn chi phí, cân nhắc ở ghép để chia tiền phòng và điện nước.',
    EDUCATION: 'Dùng thư viện trường và tài liệu miễn phí trước khi mua sách hay khóa học.',
    UNCATEGORIZED: 'Phân loại các khoản chưa rõ để biết chính xác tiền đi đâu.',
    DEFAULT: 'Ghi lại chi tiêu hằng ngày trong tuần tới để thấy khoản nào có thể cắt.',
    SAVING: 'Mỗi khi nhận tiền (trợ cấp, lương làm thêm), để riêng ngay 10% sang một tài khoản khác.',
  },
  OFFICE_WORKER: {
    FOOD: 'Mang cơm trưa đi làm 2-3 ngày mỗi tuần và đặt giới hạn cho đồ ăn giao tận nơi buổi tối.',
    TRANSPORT: 'Gộp các chuyến đi, cân nhắc gửi xe theo tháng hoặc đi chung xe với đồng nghiệp.',
    SHOPPING: 'Đặt hạn mức mua sắm cố định mỗi tháng và gỡ thẻ đã lưu trên các sàn thương mại điện tử.',
    ENTERTAINMENT: 'Rà lại các gói đăng ký (phim, nhạc, ứng dụng) và hủy gói ít dùng.',
    BILLS: 'Kiểm tra hóa đơn điện, internet, điện thoại để tìm gói rẻ hơn hoặc thiết bị tốn điện.',
    HOUSING: 'Chi phí nhà ở nên quanh 30% thu nhập; nếu cao hơn, cân nhắc thương lượng hoặc đổi chỗ khi hết hợp đồng.',
    UNCATEGORIZED: 'Phân loại các khoản chưa rõ để biết chính xác tiền đi đâu.',
    DEFAULT: 'Đặt ngân sách cho nhóm chi lớn nhất để được cảnh báo sớm khi sắp vượt.',
    SAVING: 'Cài chuyển tiền tự động sang tài khoản tiết kiệm ngay ngày nhận lương.',
  },
  SAVER: {
    FOOD: 'Lên thực đơn tuần và đi chợ một lần theo danh sách để tránh mua lặt vặt nhiều lần.',
    TRANSPORT: 'Thay vài chuyến xe công nghệ mỗi tuần bằng phương tiện công cộng và so sánh chi phí theo tuần.',
    SHOPPING: 'Ghi món muốn mua vào danh sách, chỉ mua sau khi đã đạt mục tiêu tiết kiệm tháng.',
    ENTERTAINMENT: 'Chuyển bớt hoạt động giải trí sang lựa chọn miễn phí và giữ đúng hạn mức đã đặt.',
    BILLS: 'Theo dõi hóa đơn cố định theo tháng; khoản nào tăng bất thường thì kiểm tra ngay.',
    HOUSING: 'Rà lại hợp đồng nhà và các phí đi kèm (dịch vụ, gửi xe) vì đây là khoản cố định lớn.',
    UNCATEGORIZED: 'Phân loại các khoản chưa rõ để biết chính xác tiền đi đâu.',
    DEFAULT: 'Xem lại các khoản nhỏ lặp lại nhiều lần trong tháng, đó thường là chỗ rò rỉ.',
    SAVING: 'Chuyển tiền tiết kiệm vào đầu tháng thay vì để dành phần còn lại cuối tháng.',
  },
};
