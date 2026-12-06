import React from 'react';
import { dataService } from 'librechat-data-provider';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { TConversation, TFile } from 'librechat-data-provider';
import { ChatFilesDrawer } from '../ChatFilesDrawer';

const mockUseGetFiles = jest.fn();
const mockUseGetMessagesByConvoId = jest.fn();

jest.mock('librechat-data-provider', () => {
  const actual = jest.requireActual('librechat-data-provider');
  return {
    ...actual,
    dataService: {
      ...actual.dataService,
      listCanvasDocuments: jest.fn(),
      listCanvasBoards: jest.fn(),
    },
  };
});

jest.mock('~/data-provider', () => ({
  useGetFiles: (...args: unknown[]) => mockUseGetFiles(...args),
  useGetMessagesByConvoId: (...args: unknown[]) => mockUseGetMessagesByConvoId(...args),
}));

jest.mock('@librechat/chat/components', () => ({
  DialogImage: ({ isOpen, src, title }: { isOpen: boolean; src: string; title?: string }) =>
    isOpen ? (
      <div data-testid="image-lightbox" data-src={src}>
        {title}
      </div>
    ) : null,
}));

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => key,
  useExportConversation: () => ({ exportConversation: jest.fn() }),
}));

jest.mock('@librechat/client', () => ({
  OGDialog: ({ open, children }: React.PropsWithChildren<{ open: boolean }>) =>
    open ? <div data-testid="og-dialog">{children}</div> : null,
  OGDialogContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  OGDialogHeader: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  OGDialogTitle: ({ children }: React.PropsWithChildren) => <h2>{children}</h2>,
  OGDialogDescription: ({ children }: React.PropsWithChildren) => <p>{children}</p>,
  Button: ({ children, onClick }: React.PropsWithChildren<{ onClick?: () => void }>) => (
    <button onClick={onClick}>{children}</button>
  ),
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
  Label: ({ children }: React.PropsWithChildren) => <label>{children}</label>,
  Dropdown: () => null,
  Checkbox: () => null,
  OGDialogTemplate: ({ main }: { main: React.ReactNode }) => <div>{main}</div>,
}));

const mockConversation: TConversation = {
  conversationId: 'convo-123',
  title: 'Family Vacation Planning',
  endpoint: null,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
};

const mockFiles: Partial<TFile>[] = [
  {
    file_id: 'file-1',
    filename: 'flight-itinerary.pdf',
    bytes: 204800,
    type: 'application/pdf',
    conversationId: 'convo-123',
  },
  {
    file_id: 'file-2',
    filename: 'packing-list.docx',
    bytes: 40960,
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    conversationId: 'convo-123',
  },
  {
    file_id: 'file-3',
    filename: 'other-chat.txt',
    bytes: 1024,
    type: 'text/plain',
    conversationId: 'convo-999',
  },
];

describe('ChatFilesDrawer', () => {
  beforeEach(() => {
    mockUseGetFiles.mockReturnValue({
      data: mockFiles,
      isLoading: false,
    });
    mockUseGetMessagesByConvoId.mockReturnValue({
      data: [],
      isLoading: false,
    });

    jest.mocked(dataService.listCanvasDocuments).mockResolvedValue({
      documents: [
        {
          _id: 'doc-1',
          title: 'Packing Checklist',
          docType: 'markdown',
          language: 'markdown',
          conversationId: 'convo-123',
        },
      ],
    });

    jest.mocked(dataService.listCanvasBoards).mockResolvedValue({
      boards: [
        {
          _id: 'board-1',
          title: 'Vacation Mindmap',
          rootTopic: 'Summer Trip',
          conversationId: 'convo-123',
        },
      ],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders files, canvas documents, and mindmap boards belonging to conversation', async () => {
    render(
      <ChatFilesDrawer open={true} onOpenChange={jest.fn()} conversation={mockConversation} />,
    );

    // Filtered out file-3 (belongs to convo-999)
    expect(screen.getByText('flight-itinerary.pdf')).toBeInTheDocument();
    expect(screen.getByText('packing-list.docx')).toBeInTheDocument();
    expect(screen.queryByText('other-chat.txt')).not.toBeInTheDocument();

    // Canvas doc & mindmap board loaded via fetch
    await waitFor(() => {
      expect(screen.getByText('Packing Checklist')).toBeInTheDocument();
      expect(screen.getByText('Vacation Mindmap')).toBeInTheDocument();
    });
  });

  it('filters items using search query input', async () => {
    render(
      <ChatFilesDrawer open={true} onOpenChange={jest.fn()} conversation={mockConversation} />,
    );

    await waitFor(() => {
      expect(screen.getByText('flight-itinerary.pdf')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('com_ui_search_files_artifacts');
    fireEvent.change(searchInput, { target: { value: 'flight' } });

    expect(screen.getByText('flight-itinerary.pdf')).toBeInTheDocument();
    expect(screen.queryByText('packing-list.docx')).not.toBeInTheDocument();
  });

  it('switches tabs between files, canvas, and boards', async () => {
    render(
      <ChatFilesDrawer open={true} onOpenChange={jest.fn()} conversation={mockConversation} />,
    );

    await waitFor(() => {
      expect(screen.getByText('Packing Checklist')).toBeInTheDocument();
    });

    const canvasTab = screen.getByText('com_ui_canvas_count');
    fireEvent.click(canvasTab);

    expect(screen.getByText('Packing Checklist')).toBeInTheDocument();
    expect(screen.queryByText('flight-itinerary.pdf')).not.toBeInTheDocument();
    expect(screen.queryByText('Vacation Mindmap')).not.toBeInTheDocument();
  });

  it('calls closeMenu and closes drawer when opening a canvas document', async () => {
    const mockCloseMenu = jest.fn();
    const mockOnOpenChange = jest.fn();

    render(
      <ChatFilesDrawer
        open={true}
        onOpenChange={mockOnOpenChange}
        conversation={mockConversation}
        closeMenu={mockCloseMenu}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Packing Checklist')).toBeInTheDocument();
    });

    const openButtons = screen.getAllByText('com_ui_open_in_canvas');
    fireEvent.click(openButtons[0]);

    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    expect(mockCloseMenu).toHaveBeenCalled();
  });

  it('shows uploaded and generated images linked via conversation messages even without File.conversationId', async () => {
    mockUseGetFiles.mockReturnValue({
      data: [
        {
          file_id: 'img-uploaded-1',
          filename: 'photo.png',
          filepath: '/images/user-1/photo.png',
          bytes: 51200,
          type: 'image/png',
        },
        {
          file_id: 'pdf-uploaded-1',
          filename: 'notes.pdf',
          filepath: '/api/files/download/user-1/pdf-uploaded-1',
          bytes: 10240,
          type: 'application/pdf',
        },
        {
          file_id: 'other-img-999',
          filename: 'unrelated.png',
          filepath: '/images/user-1/unrelated.png',
          bytes: 2048,
          type: 'image/png',
        },
      ],
      isLoading: false,
    });

    mockUseGetMessagesByConvoId.mockReturnValue({
      data: [
        {
          messageId: 'msg-1',
          conversationId: 'convo-123',
          files: [{ file_id: 'img-uploaded-1' }],
          content: [{ type: 'file', file: { file_id: 'pdf-uploaded-1' } }],
        },
        {
          messageId: 'msg-2',
          conversationId: 'convo-123',
          attachments: [
            {
              file_id: 'img-generated-2',
              filename: 'generated.png',
              filepath: '/images/user-1/generated.png',
              type: 'image/png',
              bytes: 65536,
              messageId: 'msg-2',
              toolCallId: 'tool-1',
            },
            {
              type: 'web_search',
              messageId: 'msg-2',
              toolCallId: 'tool-2',
            },
          ],
        },
      ],
      isLoading: false,
    });

    render(
      <ChatFilesDrawer open={true} onOpenChange={jest.fn()} conversation={mockConversation} />,
    );

    expect(screen.getByText('photo.png')).toBeInTheDocument();
    expect(screen.getByText('notes.pdf')).toBeInTheDocument();
    expect(screen.getByText('generated.png')).toBeInTheDocument();
    expect(screen.queryByText('unrelated.png')).not.toBeInTheDocument();

    const previewButtons = screen.getAllByTitle('com_ui_preview_file');
    fireEvent.click(previewButtons[0]);

    expect(screen.getByTestId('image-lightbox')).toHaveAttribute(
      'data-src',
      '/images/user-1/photo.png',
    );

    await waitFor(() => {
      expect(screen.getByText('Packing Checklist')).toBeInTheDocument();
    });
  });
});
