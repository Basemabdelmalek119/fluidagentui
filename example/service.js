// The host owns the requirements, available choices, contract and authorization.
export const service={
  title:'Library pickup',
  reviewAcknowledgement:'I confirm the pickup details.',
  steps:[
    {id:'details',pattern:'form',source:'PICK-1',title:'Who will collect your books?',fields:[
      {id:'collector',label:'Collector',kind:'choice',required:true,values:[['self','I will'],['guest','Someone else']]},
      {id:'name',label:'Collector name',kind:'text',required:true,maxLength:64,when:{field:'collector',equals:'guest'}}
    ]},
    {id:'review',pattern:'review',source:'PICK-2',title:'Review pickup',endpoint:{method:'post',path:'/pickups'}},
    {id:'done',pattern:'confirmation',source:'PICK-3',title:'Pickup confirmed'}
  ]
}
const request={type:'object',additionalProperties:false,required:['collector'],properties:{
  collector:{type:'string',enum:['self','guest']},name:{type:'string',minLength:1,maxLength:64}
}}
const receipt={type:'object',required:['reference'],properties:{reference:{type:'string'}}}
export const contract={openapi:'3.0.3',info:{title:'Library sandbox',version:'1'},paths:{
  '/pickups':{post:{operationId:'arrangePickup',
    requestBody:{required:true,content:{'application/json':{schema:request}}},
    responses:{201:{description:'Recorded',content:{'application/json':{schema:receipt,example:{reference:'LIB-DEMO-007'}}}}}
  }}
}}
