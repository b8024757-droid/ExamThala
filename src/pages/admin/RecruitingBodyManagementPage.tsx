import React, { useState } from 'react';
import { Edit, Plus, Trash2 } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select } from '@/components/ui/Input';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { slugify } from '@/utils/format';
import type { EditorialStatus, RecruitingBody } from '@/types/models';

export default function RecruitingBodyManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RecruitingBody | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [acronym, setAcronym] = useState('');
  const [name, setName] = useState('');
  const [tamilName, setTamilName] = useState('');
  const [jurisdiction, setJurisdiction] = useState<'central' | 'state'>('state');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [officialPortalUrl, setOfficialPortalUrl] = useState('');
  const [editorialStatus, setEditorialStatus] = useState<EditorialStatus>('published');

  const openCreate = () => {
    setEditing(null);
    setAcronym('');
    setName('');
    setTamilName('');
    setJurisdiction('state');
    setStateName('Tamil Nadu');
    setOfficialPortalUrl('https://');
    setEditorialStatus('published');
    setModalOpen(true);
  };

  const openEdit = (rb: RecruitingBody) => {
    setEditing(rb);
    setAcronym(rb.acronym);
    setName(rb.name);
    setTamilName(rb.tamilName || '');
    setJurisdiction(rb.jurisdiction);
    setStateName(rb.stateName || '');
    setOfficialPortalUrl(rb.officialPortalUrl);
    setEditorialStatus(rb.editorialStatus);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!acronym.trim() || !name.trim()) return;
    adminAdapter.upsertRecruitingBody({
      id: editing?.id,
      slug: editing?.slug || slugify(acronym),
      acronym: acronym.trim(),
      name: name.trim(),
      tamilName: tamilName.trim() || null,
      jurisdiction,
      stateName: jurisdiction === 'state' ? stateName.trim() || null : null,
      officialPortalUrl: officialPortalUrl.trim() || 'https://www.india.gov.in/',
      editorialStatus,
    });
    setModalOpen(false);
  };

  const columns: DataTableColumn<RecruitingBody>[] = [
    {
      accessorKey: 'acronym',
      header: 'Acronym',
      cell: ({ row }) => (
        <span className="font-bold text-primary">{row.original.acronym}</span>
      ),
    },
    {
      accessorKey: 'name',
      header: 'Commission / Board',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-on-surface">{row.original.name}</div>
          <div className="text-xs text-outline">{row.original.officialPortalUrl}</div>
        </div>
      ),
    },
    {
      accessorKey: 'jurisdiction',
      header: 'Jurisdiction',
      cell: ({ row }) => (
        <span className="text-xs capitalize">
          {row.original.jurisdiction}
          {row.original.stateName ? ` (${row.original.stateName})` : ''}
        </span>
      ),
    },
    {
      accessorKey: 'editorialStatus',
      header: 'Status',
      cell: ({ row }) => (
        <EditorialStatusBadge status={row.original.editorialStatus} />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={() => openEdit(row.original)}>
            <Edit className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteId(row.original.id)}
          >
            <Trash2 className="h-3.5 w-3.5 text-error" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Recruiting Bodies ({state.recruitingBodies.length})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Manage central and state recruiting commissions linked to examinations and notifications.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Recruiting Body
        </Button>
      </div>

      <DataTable data={state.recruitingBodies} columns={columns} pageSize={10} />

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Recruiting Body' : 'Add Recruiting Body'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="rb-acr">Acronym</FieldLabel>
              <Input
                id="rb-acr"
                required
                value={acronym}
                onChange={(e) => setAcronym(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="rb-jur">Jurisdiction</FieldLabel>
              <Select
                id="rb-jur"
                value={jurisdiction}
                onChange={(e) =>
                  setJurisdiction(e.target.value as 'central' | 'state')
                }
              >
                <option value="state">State</option>
                <option value="central">Central</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="rb-name">Full Name</FieldLabel>
            <Input
              id="rb-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="rb-ta">Tamil Name</FieldLabel>
            <Input
              id="rb-ta"
              className="font-tamil"
              value={tamilName}
              onChange={(e) => setTamilName(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="rb-url">Official Portal URL</FieldLabel>
              <Input
                id="rb-url"
                value={officialPortalUrl}
                onChange={(e) => setOfficialPortalUrl(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="rb-stat">Editorial Status</FieldLabel>
              <Select
                id="rb-stat"
                value={editorialStatus}
                onChange={(e) =>
                  setEditorialStatus(e.target.value as EditorialStatus)
                }
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Commission</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteId && adminAdapter.deleteRecruitingBody(deleteId)}
        title="Delete Recruiting Body?"
        description="Removes this recruiting body from the catalog."
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
}
