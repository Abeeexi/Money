import { Persona } from '../data/user.store';
import { CardType } from './presentation.types';

interface PersonaStyle {
  greeting: (name: string, month: string) => string;
  closing: string;
  /** Thứ tự thẻ dashboard: điều persona quan tâm nhất đứng đầu. */
  cardOrder: CardType[];
}

export const PERSONA_STYLE: Record<Persona, PersonaStyle> = {
  // Sinh viên: thân mật; ưu tiên "cần chú ý gì ngay" và ngân sách
  STUDENT: {
    greeting: (name, month) => `Chào ${name} 👋 Tổng kết tháng ${month} của bạn nè:`,
    closing: 'Cố lên, tháng sau mình làm tốt hơn nha! 💪',
    cardOrder: ['headline', 'budgets', 'breakdown', 'summary', 'saving_goal', 'recommendations'],
  },
  // Công sở: gọn, lịch sự; ưu tiên con số tổng quan
  OFFICE_WORKER: {
    greeting: (name, month) => `Chào ${name}, đây là tóm tắt tài chính tháng ${month}:`,
    closing: 'Chúc bạn một tháng làm việc hiệu quả.',
    cardOrder: ['summary', 'headline', 'budgets', 'breakdown', 'saving_goal', 'recommendations'],
  },
  // Người tiết kiệm: ưu tiên tiến độ mục tiêu để dành
  SAVER: {
    greeting: (name, month) => `Chào ${name}, báo cáo tiết kiệm tháng ${month}:`,
    closing: 'Mỗi khoản để dành đều đưa bạn gần mục tiêu hơn.',
    cardOrder: ['saving_goal', 'summary', 'budgets', 'breakdown', 'headline', 'recommendations'],
  },
};
