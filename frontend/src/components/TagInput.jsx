import { useState } from 'react'
import { X } from 'lucide-react'

// A box to add words one by one (skills, tools, languages). Each word becomes a chip.
// <TagInput items={skills} setItems={setSkills} suggestions={['PHP', 'Figma']} placeholder='e.g. Laravel' />
const TagInput = ({ items, setItems, suggestions, placeholder, listId }) => {
  const [text, setText] = useState('')

  const addItem = () => {
    const word = text.trim()
    if (word === '' || items.includes(word) || items.length >= 10) {
      setText('')
      return
    }
    setItems([...items, word])
    setText('')
  }

  const removeItem = (word) => {
    setItems(items.filter((item) => item !== word))
  }

  // Pressing Enter adds the word (and does not send the form).
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addItem()
    }
  }

  return (
    <>
      <div className='skill-input'>
        <input
          className='input'
          value={text}
          placeholder={placeholder}
          list={listId}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button className='btn btn-outline' type='button' onClick={addItem}>
          Add
        </button>
      </div>
      {suggestions && (
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
      {items.length > 0 && (
        <div className='chip-list mt-8'>
          {items.map((word) => (
            <button key={word} type='button' className='chip purple chip-remove' title='Remove' onClick={() => removeItem(word)}>
              {word} <X size={12} />
            </button>
          ))}
        </div>
      )}
    </>
  )
}

export default TagInput
