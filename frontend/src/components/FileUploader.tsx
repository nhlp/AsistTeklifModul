// src/components/FileUploader.tsx

import React, { useRef, useState } from 'react';
import {
  Box,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Typography,
  Alert,
  LinearProgress,
  Paper
} from '@mui/material';
import {
  CloudUpload,
  Delete,
  InsertDriveFile
} from '@mui/icons-material';
import { formatFileSize } from '../../src/api/contractApi';

interface FileUploaderProps {
  maxFiles?: number;
  maxFileSize?: number; // MB cinsinden
  acceptedFileTypes?: string[];
  onFilesChange: (files: File[]) => void;
  disabled?: boolean;
}

const FileUploader: React.FC<FileUploaderProps> = ({
  maxFiles = 10,
  maxFileSize = 10,
  acceptedFileTypes = ['.pdf', '.docx', '.doc', '.xlsx', '.xls', '.jpg', '.jpeg', '.png', '.txt'],
  onFilesChange,
  disabled = false
}) => {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    setError(null);

    // Dosya sayısı kontrolü
    if (selectedFiles.length + files.length > maxFiles) {
      setError(`Maksimum ${maxFiles} dosya yükleyebilirsiniz`);
      return;
    }

    // Dosya boyutu ve tip kontrolü
    const maxSizeBytes = maxFileSize * 1024 * 1024;
    for (const file of files) {
      // Boyut kontrolü
      if (file.size > maxSizeBytes) {
        setError(`"${file.name}" dosyası ${maxFileSize}MB'dan büyük olamaz`);
        return;
      }

      // Uzantı kontrolü
      const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!acceptedFileTypes.includes(fileExtension)) {
        setError(
          `"${file.name}" desteklenmeyen dosya türü. İzin verilen türler: ${acceptedFileTypes.join(', ')}`
        );
        return;
      }
    }

    const newFiles = [...selectedFiles, ...files];
    setSelectedFiles(newFiles);
    onFilesChange(newFiles);

    // Input'u temizle (aynı dosyayı tekrar seçebilmek için)
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (index: number) => {
    const newFiles = selectedFiles.filter((_, i) => i !== index);
    setSelectedFiles(newFiles);
    onFilesChange(newFiles);
    setError(null);
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <Box>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={acceptedFileTypes.join(',')}
        onChange={handleFileSelect}
        style={{ display: 'none' }}
        disabled={disabled}
      />

      <Button
        variant="outlined"
        startIcon={<CloudUpload />}
        onClick={handleButtonClick}
        disabled={disabled || selectedFiles.length >= maxFiles}
        fullWidth
      >
        Dosya Seç ({selectedFiles.length}/{maxFiles})
      </Button>

      {error && (
        <Alert severity="error" sx={{ mt: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {selectedFiles.length > 0 && (
        <Paper variant="outlined" sx={{ mt: 2, maxHeight: 300, overflow: 'auto' }}>
          <List dense>
            {selectedFiles.map((file, index) => (
              <ListItem key={index}>
                <InsertDriveFile sx={{ mr: 1, color: 'primary.main' }} />
                <ListItemText
                  primary={file.name}
                  secondary={formatFileSize(file.size)}
                />
                <ListItemSecondaryAction>
                  <IconButton
                    edge="end"
                    onClick={() => handleRemoveFile(index)}
                    disabled={disabled}
                    size="small"
                  >
                    <Delete />
                  </IconButton>
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>
        </Paper>
      )}

      <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
        İzin verilen dosya türleri: {acceptedFileTypes.join(', ')} (Max: {maxFileSize}MB)
      </Typography>
    </Box>
  );
};

export default FileUploader;