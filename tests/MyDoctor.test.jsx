// @vitest-environment jsdom
import React from 'react'
import {afterEach,expect,test,vi} from 'vitest'
import {cleanup,fireEvent,render,screen} from '@testing-library/react'
import {MyDoctor} from '../client/MyDoctor'
import {api} from '../client/api'

vi.mock('../client/api',()=>({api:vi.fn()}))
afterEach(()=>{cleanup();api.mockReset()})

const doctor = {name:'Dr Rao',email:'doctor@example.org'}

test('shows only current assignments when the patient returns',async()=>{
  api.mockResolvedValueOnce({doctors:[doctor]}).mockResolvedValueOnce({doctors:[]})
  render(<MyDoctor/>)
  expect(await screen.findByText(doctor.name)).toBeTruthy()
  expect(api).toHaveBeenCalledWith('me/doctors')
  expect(screen.getByText(doctor.email)).toBeTruthy()
  expect(screen.getByText('Assigned')).toBeTruthy()
  expect(screen.getByText(/read-only access/)).toBeTruthy()
  fireEvent.focus(window)
  expect(await screen.findByText('No doctor assigned yet.')).toBeTruthy()
  expect(screen.queryByText(doctor.email)).toBeNull()
})

test('lists all doctors and their email addresses',async()=>{
  api.mockResolvedValue({doctors:[doctor,{name:'Dr Shah',email:'shah@example.org'}]})
  render(<MyDoctor/>)
  expect(await screen.findByRole('heading',{name:'My Doctors'})).toBeTruthy()
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
  expect(screen.getByText('shah@example.org')).toBeTruthy()
})

test('a failed lookup can be retried and is distinct from an empty list',async()=>{
  api.mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce({doctors:[doctor]})
  render(<MyDoctor/>)
  await screen.findByRole('alert')
  expect(screen.queryByText('No doctor assigned yet.')).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Retry'}))
  expect(await screen.findByText(doctor.name)).toBeTruthy()
})
