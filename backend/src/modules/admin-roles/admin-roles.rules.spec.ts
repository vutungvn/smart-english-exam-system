import { describe, expect, it } from 'vitest';
import { catalogCodesOf } from '../../common/constants/permissions.js';
import { RoleCode } from '../../common/constants/roles.js';
import {
  permissionAuditDiff,
  permissionDiff,
  permissionIssues,
  permissionLabel,
} from './admin-roles.rules.js';

describe('permissionIssues', () => {
  it('ma trận mặc định của Giáo viên, Học viên hợp lệ', () => {
    expect(permissionIssues(RoleCode.TEACHER, catalogCodesOf(RoleCode.TEACHER))).toEqual([]);
    expect(permissionIssues(RoleCode.STUDENT, catalogCodesOf(RoleCode.STUDENT))).toEqual([]);
  });

  it('tắt hết quyền vẫn hợp lệ', () => {
    expect(permissionIssues(RoleCode.STUDENT, [])).toEqual([]);
  });

  it('quyền không tồn tại', () => {
    expect(permissionIssues(RoleCode.TEACHER, ['question.view', 'question.export'])).toEqual([
      { field: 'permissions', message: 'Quyền "question.export" không tồn tại' },
    ]);
  });

  it('không cấp chéo quyền quản trị hay quyền học viên cho giáo viên', () => {
    const issues = permissionIssues(RoleCode.TEACHER, ['user.view', 'attempt.view']);
    expect(issues.map((issue) => issue.message)).toEqual([
      'Quyền "Người dùng: Xem" không cấp được cho vai trò này',
      'Quyền "Làm bài thi: Xem" không cấp được cho vai trò này',
    ]);
  });

  it('có Thêm/Sửa/Xóa mà thiếu Xem', () => {
    expect(permissionIssues(RoleCode.TEACHER, ['exam.update', 'question.view'])).toEqual([
      { field: 'permissions', message: '"Đề thi": cần quyền Xem trước khi cấp Thêm, Sửa hoặc Xóa' },
    ]);
  });

  it('phân hệ không có Xem (phúc khảo) thì không đòi Xem', () => {
    expect(permissionIssues(RoleCode.STUDENT, ['regrade.create'])).toEqual([]);
  });
});

describe('permissionDiff', () => {
  it('tách quyền bật thêm và bị tắt', () => {
    expect(
      permissionDiff(['question.view', 'question.delete'], ['question.view', 'exam.view']),
    ).toEqual({ granted: ['exam.view'], revoked: ['question.delete'] });
  });

  it('không đổi gì', () => {
    expect(permissionDiff(['a', 'b'], ['b', 'a'])).toEqual({ granted: [], revoked: [] });
  });
});

describe('permissionAuditDiff', () => {
  it('ghi theo nhãn tiếng Việt, Có/Không', () => {
    expect(permissionAuditDiff({ granted: ['exam.view'], revoked: ['question.delete'] })).toEqual({
      before: { 'Đề thi: Xem': 'Không', 'Câu hỏi: Xóa': 'Có' },
      after: { 'Đề thi: Xem': 'Có', 'Câu hỏi: Xóa': 'Không' },
    });
  });

  it('mã lạ giữ nguyên', () => {
    expect(permissionLabel('foo.bar')).toBe('foo.bar');
  });
});
