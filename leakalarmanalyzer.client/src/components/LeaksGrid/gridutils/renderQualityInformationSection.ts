import type { BackendReportResponse, NotGoodQualityInfo } from '../types';

const sanitizeHtml = (value: string | null | undefined): string => {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const formatDateTime = (dateTime: string | Date | null | undefined): string => {
  if (!dateTime) return 'N/A';
  try {
    const date = new Date(dateTime);
    if (isNaN(date.getTime())) return 'N/A';
    return date.toLocaleString();
  } catch {
    return 'N/A';
  }
};

export function renderQualityInformationSection(reportData: BackendReportResponse): string {
  const qualityInfos =
    reportData.notGoodQualityInfos ??
    (reportData as unknown as Record<string, unknown>).NotGoodQualityInfos ??
    null;

  if (!Array.isArray(qualityInfos) || qualityInfos.length === 0) {
    return '';
  }

  // Normalize the data to handle different property name cases
  const normalizedInfos = qualityInfos.map((info: NotGoodQualityInfo) => ({
    instrumentName: info.InstrumentName ?? info.instrumentName ?? 'N/A',
    quality: info.Quality ?? info.quality ?? 'N/A',
    startTime: info.StartTime ?? info.startTime ?? null,
    endTime: info.EndTime ?? info.endTime ?? null,
  }));

  return `
  <div class="quality-information-table">
    <h3>Quality Information</h3>
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Instrument Name</th>
            <th>Quality</th>
            <th>Start Time</th>
            <th>End Time</th>
          </tr>
        </thead>
        <tbody>
          ${normalizedInfos
            .map(
              (info) => `
            <tr>
              <td>${sanitizeHtml(info.instrumentName)}</td>
              <td>${sanitizeHtml(info.quality)}</td>
              <td>${formatDateTime(info.startTime)}</td>
              <td>${formatDateTime(info.endTime)}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </div>
  `;
}

