"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { fetchCurrentUser } from "../../../features/auth/api/authApi";
import { getUserRole } from "../../../../lib/authUtils";
import { useStudentRequests } from "../../../features/studentrequest/hooks/useStudentRequests";
import StudentRequestCard from "../../../features/studentrequest/components/StudentRequestCard";
import { StudentRequest } from "../../../features/studentrequest/types/types";
import { acceptStudentRequest, rejectStudentRequest } from "../../../features/studentrequest/api/studentRequestsApi";
import { isStudentGrade } from "../../../features/studentform/grades";
import LoadingPage from "../../../components/ui/LoadingPage";

export default function StudentRequestsPage() {
  const router = useRouter();
  const locale = useLocale();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function syncAuth() {
      try {
        await fetchCurrentUser();
        const role = getUserRole();

        if (role !== 'ADMIN') {
          router.push(`/${locale}`);
          return;
        }

        if (isMounted) {
          setIsAuthenticated(true);
        }
      } catch {
        if (isMounted) {
          setIsAuthenticated(false);
          router.push(`/${locale}/login`);
        }
      }
    }

    syncAuth();

    return () => {
      isMounted = false;
    };
  }, [locale, router]);

  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  // Keep hook call unconditional to preserve hooks order; enable fetching only when authenticated
  const { data, total, totalPages, loading, error, markRejected, refetch } = useStudentRequests(
    !!isAuthenticated,
    currentPage,
    15,
    statusFilter,
    dateFilter
  );
  const [selected, setSelected] = useState<StudentRequest | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const openRequest = (request: StudentRequest) => {
    setSelected(request);
  };

  const handleAccept = async (e: React.MouseEvent, req: StudentRequest) => {
    e.stopPropagation();
    if (!req.id || processingId === req.id || (req.status && req.status !== 'PENDING')) return;
    if (!req.gender) return alert("Select girl or boy before approving.");
    if (!isStudentGrade(req.grade)) return alert("Select a grade from 1 to 11 before approving.");
    const feeFromHistory = req.registrationPayment == null ? req.registrationPaymentAtSubmission : null;
    const confirmation = feeFromHistory == null
      ? "Are you sure you want to accept this student request and save to the student table?"
      : `Accept this student request and save the registration fee of LKR ${feeFromHistory} that was in effect when it was submitted?`;
    if (!confirm(confirmation)) return;
    
    setProcessingId(req.id);
    try {
      await acceptStudentRequest(req.id, req, feeFromHistory ?? undefined);
      alert("Student accepted and successfully saved to student database!");
      refetch();
    } catch (err: any) {
      alert("Error accepting student: " + err.message);
    } finally {
      setProcessingId(null);
      setSelected(null);
    }
  };

  const handleReject = async (e: React.MouseEvent, req: StudentRequest) => {
    e.stopPropagation();
    if (!req.id || processingId === req.id || (req.status && req.status !== 'PENDING')) return;
    if (!confirm("Are you sure you want to reject this student request?")) return;
    
    setProcessingId(req.id);
    try {
      await rejectStudentRequest(req.id);
      setSelected((current) => current?.id === req.id ? { ...current, status: 'REJECTED' } : current);
      markRejected(req.id);
      void refetch();
    } catch (err: any) {
      alert("Error rejecting student: " + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  if (isAuthenticated === null) return <LoadingPage />;
  if (!isAuthenticated) return null;

  return (
    <main className="admin-workspace min-h-screen bg-slate-50 flex-1 ml-0 md:ml-64 p-4 md:p-8 pt-20 md:pt-12">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between md:p-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Student Requests
            </h1>
            <p className="mt-2 text-sm text-slate-500">Review and manage student requests.</p>
          </div>
          <div>
            <button
              onClick={() => refetch()}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Filters Section */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4 justify-between items-end md:items-center">
          <div className="flex flex-wrap gap-4 items-center w-full md:w-auto">
            {/* Status Filter */}
            <div className="flex flex-col gap-1 w-full sm:w-48">
              <label htmlFor="status-filter" className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all cursor-pointer"
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="ACCEPTED">Accepted</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            {/* Created Date Filter */}
            <div className="flex flex-col gap-1 w-full sm:w-56">
              <label htmlFor="date-filter" className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Created Date</label>
              <div className="relative flex items-center">
                <input
                  id="date-filter"
                  type="date"
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-10 py-2 text-slate-700 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all cursor-pointer"
                />
                {dateFilter && (
                  <button
                    onClick={() => {
                      setDateFilter("");
                      setCurrentPage(1);
                    }}
                    className="absolute right-3 text-slate-400 hover:text-slate-600 transition-colors text-xs font-semibold"
                    title="Clear date"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Reset Filters / Stats Info */}
          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            {(statusFilter || dateFilter) && (
              <button
                onClick={() => {
                  setStatusFilter("");
                  setDateFilter("");
                  setCurrentPage(1);
                }}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-sm rounded-xl transition-colors"
              >
                Clear All Filters
              </button>
            )}
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl">
              Total: <span className="text-slate-700 font-bold">{total}</span> Requests
            </div>
          </div>
        </div>

        {loading && <p className="text-slate-600">Loading requests…</p>}
        {error && <p className="text-red-600">Failed to load requests: {error.message}</p>}

        {!loading && data.length === 0 && (
          <p className="text-slate-600">No student requests found.</p>
        )}

        {!loading && data.length > 0 && (
          <>
            <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Name</th>
                    <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Address</th>
                    <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Phone 1</th>
                    <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Birthday</th>
                    <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Gender</th>
                    <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Request Date</th>
                    <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Status</th>
                    <th className="px-6 py-4 font-semibold text-slate-700 text-sm text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.map((r) => (
                    <tr
                      key={r.id}
                      className="cursor-pointer transition-colors duration-200 hover:bg-slate-50"
                      onClick={() => openRequest(r)}
                    >
                      <td className="px-6 py-4 text-sm font-medium text-slate-900">{r.fullNameWithSurname || 'N/A'}</td>
                      <td className="px-6 py-4 text-sm text-slate-600">{r.address || 'N/A'}</td>
                      <td className="px-6 py-4 text-sm text-slate-600">{r.phone1 || 'N/A'}</td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {r.dob ? new Date(r.dob).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">{r.gender === 'GIRL' ? 'Girl' : r.gender === 'BOY' ? 'Boy' : '—'}</td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A'}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                          r.status === 'ACCEPTED' ? 'bg-green-100 text-green-800' :
                          r.status === 'REJECTED' ? 'bg-red-100 text-red-800' :
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {r.status || 'PENDING'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openRequest(r);
                          }}
                          className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100"
                          title="View Details"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between rounded-3xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
                <div className="flex flex-1 justify-between sm:hidden">
                  <button
                    onClick={() => setCurrentPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setCurrentPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="relative ml-3 inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150"
                  >
                    Next
                  </button>
                </div>
                <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-slate-500 font-medium">
                      Showing <span className="text-slate-800 font-semibold">{Math.min((currentPage - 1) * 15 + 1, total)}</span> to{' '}
                      <span className="text-slate-800 font-semibold">{Math.min(currentPage * 15, total)}</span> of{' '}
                      <span className="text-slate-800 font-semibold">{total}</span> requests
                    </p>
                  </div>
                  <div>
                    <nav className="isolate inline-flex -space-x-px rounded-xl shadow-sm border border-slate-200 overflow-hidden" aria-label="Pagination">
                      <button
                        onClick={() => setCurrentPage(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="relative inline-flex items-center px-3 py-2 text-slate-400 hover:bg-slate-50 focus:z-20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150 border-r border-slate-200"
                      >
                        <span className="sr-only">Previous</span>
                        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                          <path fillRule="evenodd" d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z" clipRule="evenodd" />
                        </svg>
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                        <button
                          key={p}
                          onClick={() => setCurrentPage(p)}
                          aria-current={p === currentPage ? 'page' : undefined}
                          className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold border-r border-slate-200 last:border-r-0 transition-colors duration-150 ${
                            p === currentPage
                              ? 'z-10 bg-sky-600 text-white'
                              : 'text-slate-900 bg-white hover:bg-slate-50'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                      <button
                        onClick={() => setCurrentPage(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="relative inline-flex items-center px-3 py-2 text-slate-400 hover:bg-slate-50 focus:z-20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150"
                      >
                        <span className="sr-only">Next</span>
                        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                          <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </nav>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {selected && (
          <StudentRequestCard
            request={selected}
            onClose={() => setSelected(null)}
            onAccept={handleAccept}
            onReject={handleReject}
            processingId={processingId}
          />
        )}
      </div>
    </main>
  );
}
