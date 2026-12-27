import { useMemo, useState } from 'react';
import { Info, Lock, RotateCw, Save, ShieldCheck, TriangleAlert, Undo2 } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  api,
  useGetRolePermissionsQuery,
  useUpdateRolePermissionsMutation,
  type PermissionModuleRow,
  type RolePermissionMatrix,
} from '@/api/generated';
import { AppDialog } from '@/components/AppDialog';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/button';
import { ErrorState, SuccessBanner } from '@/features/question-bank/components/ListStates';
import { useAppDispatch } from '@/hooks/hooks';
import { cn } from '@/lib/utils';
import { codeLabel, diffCodes, toggleCode } from '../labels';
import { useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

/** Bản đang sửa: các quyền được tích và phiên bản ma trận lúc bắt đầu sửa (gửi kèm khi lưu) */
interface Draft {
  codes: Set<string>;
  version: string;
}

const grantedOf = (matrix: RolePermissionMatrix) =>
  new Set(
    matrix.modules.flatMap((row) =>
      row.cells.flatMap((cell) => (cell.granted && cell.code ? [cell.code] : [])),
    ),
  );

/** Ma trận quyền của một vai trò: tích/bỏ, hoàn tác, lưu có xác nhận, báo xung đột phiên bản */
export function RoleMatrixCard({ roleId }: { roleId: string }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { data, error, isLoading, refetch } = useGetRolePermissionsQuery(roleId, {
    refetchOnMountOrArgChange: true,
  });
  const [update, { isLoading: saving }] = useUpdateRolePermissionsMutation();
  const matrix = data?.data;
  const saved = useMemo(() => (matrix ? grantedOf(matrix) : new Set<string>()), [matrix]);

  // null: chưa sửa gì, hiện đúng bản trên server (kể cả khi server vừa đổi)
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [flash, setFlash] = useState<string>();

  if (isLoading) return <MatrixSkeleton />;
  if (!matrix) {
    return (
      <section className="surface-card">
        <ErrorState
          message={error ? toApiError(error).message : t('Không tải được ma trận quyền')}
          onRetry={() => void refetch()}
        />
      </section>
    );
  }

  const { role } = matrix;
  const selected = draft?.codes ?? saved;
  const diff = diffCodes(saved, selected);
  const dirty = diff.granted.length + diff.revoked.length > 0;
  const editable = !role.fixed && !saving;

  const toggle = (row: PermissionModuleRow, code: string) => {
    setFlash(undefined);
    setDraft({
      codes: toggleCode(selected, row, code),
      version: draft?.version ?? role.updatedAt,
    });
  };

  const discard = () => {
    setDraft(null);
    setSaveError(undefined);
  };

  const reload = async () => {
    setReloading(true);
    await refetch();
    setReloading(false);
    setDraft(null);
    setConflict(false);
    setSaveError(undefined);
  };

  const save = async () => {
    setSaveError(undefined);
    try {
      const result = await update({
        id: roleId,
        updateRolePermissionsDto: {
          permissions: [...selected],
          updatedAt: draft?.version ?? role.updatedAt,
        },
      }).unwrap();
      // Hiện ngay bản server trả về, không chờ tải lại (tránh nháy về bản cũ)
      dispatch(api.util.upsertQueryData('getRolePermissions', roleId, result));
      setDraft(null);
      setFlash(
        t(
          'Đã lưu quyền của {{name}}. Thao tác bị tắt bị chặn ngay; menu của người dùng cập nhật khi họ tải lại trang.',
          { name: t(role.name) },
        ),
      );
    } catch (cause) {
      const apiError = toApiError(cause);
      if (apiError.code === 'VERSION_CONFLICT') setConflict(true);
      else
        setSaveError(
          apiError.fieldErrors.length
            ? apiError.fieldErrors.map((item) => item.message).join(' · ')
            : apiError.message,
        );
    } finally {
      setConfirmOpen(false);
    }
  };

  return (
    <section className="surface-card">
      <header className="flex flex-col gap-1 border-b border-border p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
          <ShieldCheck className="size-5 text-primary" />
          {t('Ma trận quyền: {{name}}', { name: t(role.name) })}
        </h2>
        <p className="text-sm text-muted-foreground">
          {role.fixed
            ? t('Quản trị viên luôn có đủ quyền quản trị; ma trận này chỉ để xem.')
            : t(
                'Tích để cho phép. Bật Thêm, Sửa hoặc Xóa sẽ tự bật Xem; tắt Xem sẽ tắt cả phân hệ. Quyền chỉ áp dụng trên dữ liệu người dùng được phép (ví dụ giáo viên vẫn chỉ sửa câu hỏi của mình).',
              )}
        </p>
      </header>

      <div className="space-y-4 p-5 sm:p-6">
        {role.fixed && (
          <div className="flex items-start gap-2.5 rounded-xl bg-surface-low p-3 text-xs font-medium text-foreground">
            <Lock className="mt-0.5 size-4 shrink-0" />
            <p>
              {t(
                'Hệ thống chỉ có một quản trị viên. Khóa quyền của vai trò này để không ai tự khóa mình khỏi trang quản trị. Các phân hệ có nhãn “Cốt lõi” là quyền không bao giờ cấp cho vai trò khác.',
              )}
            </p>
          </div>
        )}
        {flash && <SuccessBanner message={flash} onClose={() => setFlash(undefined)} />}
        {conflict && (
          <FormAlert
            message={t(
              'Ma trận quyền đã được sửa ở nơi khác. Tải bản mới nhất rồi sửa lại; thay đổi chưa lưu ở đây sẽ mất.',
            )}
          >
            <button
              type="button"
              disabled={reloading}
              onClick={() => void reload()}
              className="inline-flex items-center gap-1 underline-offset-4 hover:underline disabled:opacity-60"
            >
              <RotateCw className={cn('size-3.5', reloading && 'animate-spin')} />
              {reloading ? t('Đang tải…') : t('Tải bản mới nhất')}
            </button>
          </FormAlert>
        )}
        {saveError && <FormAlert message={saveError} onClose={() => setSaveError(undefined)} />}

        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-140 text-sm">
            <thead className="bg-surface-low text-xs font-semibold text-subtle">
              <tr>
                <th scope="col" className="px-4 py-3 text-left">
                  {t('Phân hệ')}
                </th>
                {matrix.actions.map((column) => (
                  <th key={column.action} scope="col" className="w-20 px-2 py-3 text-center">
                    {t(column.label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {matrix.modules.map((row) => (
                <tr key={row.module}>
                  <th scope="row" className="px-4 py-3 text-left font-normal">
                    <span className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                      {t(row.label)}
                      {row.core && (
                        <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-semibold text-on-warning-soft">
                          {t('Cốt lõi')}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {t(row.description)}
                    </span>
                  </th>
                  {row.cells.map((cell) => {
                    const code = cell.code;
                    if (!code) {
                      return (
                        <td
                          key={cell.action}
                          className="px-2 py-3 text-center text-subtle"
                          title={t('Không áp dụng cho phân hệ này')}
                        >
                          –
                        </td>
                      );
                    }
                    const checked = selected.has(code);
                    const changed = checked !== saved.has(code);
                    return (
                      <td
                        key={cell.action}
                        className={cn(
                          'px-2 py-3 text-center transition-colors',
                          changed && 'bg-warning-soft',
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!editable}
                          onChange={() => toggle(row, code)}
                          aria-label={codeLabel(matrix.modules, code)}
                          className="size-5 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-60"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {!role.fixed && (
        <footer className="flex flex-col gap-3 border-t border-border p-5 sm:flex-row sm:items-center sm:p-6">
          <p className="text-sm text-muted-foreground sm:mr-auto">
            {dirty ? (
              <>
                {t('Chưa lưu: bật')}{' '}
                <span className="font-semibold text-success">{diff.granted.length}</span>
                {t(', tắt')}{' '}
                <span className="font-semibold text-destructive">{diff.revoked.length}</span>{' '}
                {t('quyền')}
              </>
            ) : (
              t('Chưa có thay đổi')
            )}
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-xl px-4"
            disabled={!dirty || saving}
            onClick={discard}
          >
            <Undo2 />
            {t('Hoàn tác')}
          </Button>
          <Button
            type="button"
            className="h-11 rounded-xl px-5 font-semibold"
            disabled={!dirty || saving || conflict}
            onClick={() => setConfirmOpen(true)}
          >
            <Save />
            {t('Lưu thay đổi')}
          </Button>
        </footer>
      )}

      <AppDialog
        open={confirmOpen}
        onOpenChange={(open) => !open && setConfirmOpen(false)}
        busy={saving}
        title={t('Lưu quyền của {{name}}?', { name: t(role.name) })}
        description={t('Áp dụng ngay cho {{userCount}} người dùng thuộc vai trò này.', {
          userCount: role.userCount.toLocaleString(currentLocale()),
        })}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              className="h-11 rounded-xl px-4"
              disabled={saving}
              onClick={() => setConfirmOpen(false)}
            >
              {t('Hủy')}
            </Button>
            <Button
              type="button"
              className="h-11 rounded-xl px-4"
              disabled={saving}
              onClick={() => void save()}
            >
              <Save />
              {saving ? t('Đang lưu…') : t('Lưu và áp dụng')}
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          {selected.size === 0 && (
            <div className="flex items-start gap-2.5 rounded-xl bg-danger-soft p-3 text-xs font-medium text-on-danger-soft">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
              <p>
                {t(
                  'Bạn đang tắt toàn bộ quyền của {{name}}. Người dùng thuộc vai trò này sẽ không dùng được chức năng nào ngoài hồ sơ cá nhân.',
                  { name: t(role.name) },
                )}
              </p>
            </div>
          )}
          <ChangeList
            title={t('Bật')}
            tone="text-success"
            codes={diff.granted}
            rows={matrix.modules}
          />
          <ChangeList
            title={t('Tắt')}
            tone="text-destructive"
            codes={diff.revoked}
            rows={matrix.modules}
          />
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            {t(
              'Thao tác bị tắt bị chặn từ lượt bấm kế tiếp; menu, nút của người dùng cập nhật khi họ tải lại trang.',
            )}
          </p>
        </div>
      </AppDialog>
    </section>
  );
}

function ChangeList({
  title,
  tone,
  codes,
  rows,
}: {
  title: string;
  tone: string;
  codes: string[];
  rows: PermissionModuleRow[];
}) {
  const { t } = useTranslation();
  if (codes.length === 0) return null;
  return (
    <div>
      <p className={cn('font-semibold', tone)}>
        {t('{{title}} {{codesCount}} quyền', { title, codesCount: codes.length })}
      </p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
        {codes.map((code) => (
          <li key={code}>{codeLabel(rows, code)}</li>
        ))}
      </ul>
    </div>
  );
}

function MatrixSkeleton() {
  return (
    <section aria-hidden className="space-y-3 surface-card p-5 sm:p-6">
      <div className="h-6 w-1/3 animate-pulse rounded bg-border/60" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-border/60" />
      ))}
    </section>
  );
}
