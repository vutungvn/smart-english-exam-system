import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useCreateKnowledgeNoteMutation,
  useUpdateKnowledgeNoteMutation,
  type KnowledgeNoteDetail,
} from '@/api/generated';
import { NoteForm } from './NoteForm';

vi.mock('@/api/generated', () => ({
  useCreateKnowledgeNoteMutation: vi.fn(),
  useUpdateKnowledgeNoteMutation: vi.fn(),
}));

const note: KnowledgeNoteDetail = {
  id: 'n1',
  title: 'Mạo từ',
  category: 'GRAMMAR',
  skill: 'READING',
  part: 5,
  content: 'Nội dung cũ',
  isActive: true,
  status: 'READY',
  createdAt: '2026-12-27T00:00:00.000Z',
  updatedAt: '2026-12-27T00:00:00.000Z',
};
const failure = (status: number, code: string, details?: unknown) => ({
  status,
  data: { success: false, status, error: { code, message: 'Lỗi từ server', details } },
});

const save = vi.fn();
const props = { onDirtyChange: vi.fn(), onSaved: vi.fn(), onReload: vi.fn() };

describe('NoteForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const trigger = (arg: unknown) => ({ unwrap: () => save(arg) as Promise<unknown> });
    vi.mocked(useCreateKnowledgeNoteMutation).mockReturnValue([trigger] as never);
    vi.mocked(useUpdateKnowledgeNoteMutation).mockReturnValue([trigger] as never);
  });

  it('đổi kỹ năng thì bỏ Part cũ; lưu gửi kèm updatedAt của bản đang sửa', async () => {
    save.mockResolvedValue({});
    render(<NoteForm note={note} {...props} />);
    await userEvent.selectOptions(screen.getByLabelText('Kỹ năng'), 'WRITING');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    expect(save).toHaveBeenCalledWith({
      id: 'n1',
      updateKnowledgeNoteDto: expect.objectContaining({
        skill: 'WRITING',
        part: null,
        updatedAt: note.updatedAt,
      }) as unknown,
    });
  });

  it('người khác vừa sửa: giữ nội dung đang gõ và cho tải bản mới', async () => {
    save.mockRejectedValue(failure(409, 'VERSION_CONFLICT'));
    render(<NoteForm note={note} {...props} />);
    const content = screen.getByRole('textbox', { name: /Nội dung/ });
    await userEvent.type(content, ' thêm');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Tải bản mới nhất' }));
    expect(props.onReload).toHaveBeenCalled();
    expect(props.onSaved).not.toHaveBeenCalled();
    expect((content as HTMLTextAreaElement).value).toBe('Nội dung cũ thêm');
  });

  it('tiêu đề trùng thì lỗi hiện ngay tại ô', async () => {
    const message = 'Đã có ghi chú với tiêu đề này';
    save.mockRejectedValue(failure(400, 'VALIDATION_ERROR', [{ field: 'title', message }]));
    render(<NoteForm note={null} {...props} />);
    await userEvent.type(screen.getByRole('textbox', { name: /Tiêu đề/ }), 'Mạo từ');
    await userEvent.type(screen.getByRole('textbox', { name: /Nội dung/ }), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm ghi chú' }));
    expect(await screen.findByText(message)).toBeTruthy();
  });
});
