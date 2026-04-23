// -----------------------------------------------------------------------------
// src/components/DataTable.jsx
// Wrapper autour de shadcn <Table> qui gère :
//   - état de chargement (rows skeleton)
//   - état vide (message centré)
//   - colonnes via prop `columns` : [{ key, header, render }]
//   - rowKey via `getRowKey(row)` (sinon index par défaut)
// -----------------------------------------------------------------------------

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';

export default function DataTable({
  columns,
  rows,
  loading,
  emptyMessage = 'Aucun résultat.',
  getRowKey,
  skeletonRows = 5,
}) {
  return (
    <div className="rounded-md border bg-white">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((col) => (
              <TableHead key={col.key} className={col.headerClass}>
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading
            ? Array.from({ length: skeletonRows }).map((_, i) => (
                <TableRow key={`skel-${i}`}>
                  {columns.map((col) => (
                    <TableCell key={col.key}>
                      <Skeleton className="h-4 w-full max-w-[140px]" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : rows.length === 0
              ? (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              )
              : rows.map((row, i) => (
                  <TableRow key={getRowKey ? getRowKey(row) : i}>
                    {columns.map((col) => (
                      <TableCell key={col.key} className={col.cellClass}>
                        {col.render ? col.render(row) : row[col.key]}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
        </TableBody>
      </Table>
    </div>
  );
}
