// @vitest-environment jsdom
import React from 'react'
import {afterEach, expect, test, vi} from 'vitest'
import {cleanup, render, screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {Editor} from '../client/Editor'

HTMLDialogElement.prototype.showModal = function(){this.open = true}
HTMLDialogElement.prototype.close = function(){this.open = false}
afterEach(()=>{cleanup();vi.unstubAllGlobals()})

function open(item={}) {
  const close = vi.fn(), refresh = vi.fn()
  const request = vi.fn().mockResolvedValue({ok:true,json:async()=>({id:5})})
  vi.stubGlobal('fetch',request)
  render(<Editor item={{day:'2024-10-15',slot:0,...item}} close={close} refresh={refresh}/>)
  return {user:userEvent.setup(),request,close,refresh,value:screen.getByLabelText(/Glucose/)}
}

test('saves a numeric reading and refreshes the selected date',async()=>{
  const {user,request,value,close,refresh} = open()
  expect(document.activeElement).toBe(value)
  await user.selectOptions(screen.getByLabelText('Time slot'),'After lunch')
  await user.type(value,'130')
  await user.click(screen.getByText('Save reading'))
  expect(request).toHaveBeenCalledWith('/api/readings',expect.objectContaining({method:'POST'}))
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({day:'2024-10-15',slot:2,value:130})
  expect(close).toHaveBeenCalledOnce()
  expect(refresh).toHaveBeenCalledWith('2024-10-15')
})

test('shows validation feedback without closing and allows retry',async()=>{
  const {user,request,close,value} = open()
  request.mockResolvedValueOnce({ok:false,status:400,json:async()=>({error:'Please enter a glucose value.'})})
  await user.click(screen.getByText('Save reading'))
  expect(screen.getByRole('alert').textContent).toBe('Please enter a glucose value.')
  expect(JSON.parse(request.mock.calls[0][1].body).value).toBeNull()
  expect(close).not.toHaveBeenCalled()
  await user.type(value,'90')
  await user.click(screen.getByText('Save reading'))
  expect(close).toHaveBeenCalledOnce()
})

test('edits the existing entry by ID',async()=>{
  const {user,request,value} = open({id:7,value:105})
  expect(value.value).toBe('105')
  await user.clear(value)
  await user.type(value,'106')
  await user.click(screen.getByText('Save reading'))
  expect(request).toHaveBeenCalledWith('/api/readings/7',expect.objectContaining({method:'PUT'}))
})

test('cancel never saves',async()=>{
  const {user,request,close} = open()
  await user.click(screen.getByText('Cancel'))
  expect(request).not.toHaveBeenCalled()
  expect(close).toHaveBeenCalledOnce()
})
