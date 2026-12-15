import { Download, FileText, Link as LinkIcon } from 'lucide-react'

// The link and the files the student sent with the work.
const FileList = ({ link, files }) => {
  if (!link && (!files || files.length === 0)) {
    return <p className='muted'>No files or links were sent.</p>
  }

  return (
    <div className='file-list'>
      {link && (
        <a className='file-item' href={link} target='_blank' rel='noreferrer'>
          <LinkIcon size={18} />
          <span>{link}</span>
        </a>
      )}
      {files &&
        files.map((file, index) => (
          <a className='file-item' href={file.url} target='_blank' rel='noreferrer' key={index} download>
            <FileText size={18} />
            <span>{file.name}</span>
            <small className='muted'>{file.size ? Math.ceil(file.size / 1024) + ' KB' : ''}</small>
            <Download size={16} />
          </a>
        ))}
    </div>
  )
}

export default FileList
