import { Category } from '../data/transaction.types';
import { Persona } from '../data/user.store';

export const CATEGORY_LABEL: Record<Category, string> = {
  FOOD: 'ăn uống',
  TRANSPORT: 'đi lại',
  SHOPPING: 'mua sắm',
  BILLS: 'hóa đơn',
  HOUSING: 'nhà ở',
  ENTERTAINMENT: 'giải trí',
  HEALTH: 'sức khỏe',
  EDUCATION: 'học tập',
  TRANSFER: 'chuyển khoản',
  SALARY: 'lương/thu nhập',
  SAVING: 'để dành',
  OTHER: 'khác',
  UNCATEGORIZED: 'chưa phân loại',
};

export const PERSONA_DESCRIPTION: Record<Persona, string> = {
  STUDENT: 'sinh viên, thu nhập thấp/không đều (trợ cấp, làm thêm), cần mẹo tiết kiệm cụ thể, rẻ, dễ làm',
  OFFICE_WORKER: 'dân công sở, thu nhập ổn định hàng tháng, bận rộn, cần cân bằng tiện lợi và tiết kiệm',
  SAVER: 'người ưu tiên tiết kiệm, theo dõi sát mục tiêu để dành, muốn biết từng khoản rò rỉ',
};
