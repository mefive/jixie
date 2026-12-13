import { useState } from 'react';
import { Alert, Button, Modal, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { complex } from './complex';

/**
 * 仅在用户选择文档并确认后追加一个单元，不覆盖或运行已有代码。
 *
 * Append a cell only after explicit document selection. Never replace or execute existing code.
 */
export const ReportReference = complex.component(() => {
  const store = complex.useStore();
  const { t } = useTranslation('factor');
  const [open, setOpen] = useState(false);
  const [documentId, setDocumentId] = useState<string>();
  const documents = store.referenceDocuments;
  const reference = store.referenceLoader;
  const report = store.reportDetail;

  if (report?.status !== 'done') {
    return null;
  }

  const show = () => {
    setDocumentId(undefined);
    documents.reset();
    reference.reset();
    setOpen(true);
    void documents.run().catch(() => {});
  };

  const append = async () => {
    if (!documentId || reference.loading || reference.loaded) {
      return;
    }

    await reference.run({ documentId, report }).catch(() => {});
  };

  return (
    <>
      <button type="button" className="jx-workbench-link" onClick={show}>
        {t('reference.action')}
      </button>
      <Modal
        open={open}
        title={t('reference.action')}
        onCancel={() => setOpen(false)}
        closable={!reference.loading}
        keyboard={!reference.loading}
        mask={{ closable: !reference.loading }}
        footer={
          reference.result ? (
            <Button
              type="primary"
              target="_blank"
              rel="noopener noreferrer"
              href={`/research?document=${encodeURIComponent(reference.result.id)}`}
              onClick={() => setOpen(false)}
            >
              {t('reference.open')}
            </Button>
          ) : (
            <Button
              type="primary"
              onClick={append}
              disabled={!documentId}
              loading={reference.loading}
            >
              {t('reference.insert')}
            </Button>
          )
        }
      >
        {reference.result ? (
          <p>{t('reference.added', { title: reference.result.title })}</p>
        ) : (
          <div className="jx-factor-reference">
            <p>{t('reference.hint')}</p>
            <Select
              aria-label={t('reference.choose')}
              placeholder={t('reference.choose')}
              value={documentId}
              onChange={setDocumentId}
              showSearch={{ optionFilterProp: 'label' }}
              disabled={reference.loading}
              loading={documents.loading}
              notFoundContent={t('reference.empty')}
              options={documents.result?.map(({ id, title }) => ({ value: id, label: title }))}
            />
            {documents.error && <Alert type="error" title={documents.errorObject?.message} />}
            {reference.error && <Alert type="error" title={reference.errorObject?.message} />}
          </div>
        )}
      </Modal>
    </>
  );
}, 'ReportReference');
