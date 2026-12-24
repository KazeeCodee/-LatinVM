import { TableCell } from "@/components/ui/table";
import { formatStudioDate, formatStudioTime, isSameStudioDay } from "@/lib/datetime";

export function BookingTimeCells({ startsAt, endsAt }: { startsAt: Date; endsAt: Date }) {
  return (
    <>
      <TableCell data-label="Fecha">
        <time dateTime={startsAt.toISOString()}>{formatStudioDate(startsAt)}</time>
      </TableCell>
      <TableCell data-label="Horario">
        <span className="font-medium">
          {formatStudioTime(startsAt)} –{" "}
          <time dateTime={endsAt.toISOString()}>
            {!isSameStudioDay(startsAt, endsAt) && formatStudioDate(endsAt) + " "}
            {formatStudioTime(endsAt)}
          </time>
        </span>
      </TableCell>
    </>
  );
}
