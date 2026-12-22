import { rfcStatusLabel } from '@/lib/rfc';

export const RfcStatus = ({ status }: { status: string }) => (
  <span className="status" data-rfc-status={status}>
    {rfcStatusLabel(status)}
  </span>
);
