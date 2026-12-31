import '@servicenow/sdk/global'
import { CrossScopePrivilege } from '@servicenow/sdk/core'

// What the server code asks of the global scope. The platform writes such a row at the first use and shows a blue line to the
// person who triggered it. With these rows in the package no player is the first.
// After a new server feature: play once, read sys_scope_privilege of this app, and add what is new.
// The comment behind each id says how it is made: md5 of '<scope>/<table>/<name>'. test/base-ids.test.mjs checks them.

CrossScopePrivilege({
    $id: Now.ID['cb5d7eca13c8a76891f3e060b1710f76'], // sys_scope_privilege/execute/RESTAPIRequest
    operation: 'execute',
    status: 'allowed',
    targetName: 'RESTAPIRequest',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['8cb37cfb55dbe96b2afc8a3aed9a16d7'], // sys_scope_privilege/execute/RESTAPIRequestBody
    operation: 'execute',
    status: 'allowed',
    targetName: 'RESTAPIRequestBody',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['b0d0f66db6ecca6461bd46b4ab1b1a27'], // sys_scope_privilege/execute/GlideRecord.setValue
    operation: 'execute',
    status: 'allowed',
    targetName: 'GlideRecord.setValue',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['6b5ceec879f6c3d2e6845da8c0ffb51e'], // sys_scope_privilege/execute/GlideRecord.insert
    operation: 'execute',
    status: 'allowed',
    targetName: 'GlideRecord.insert',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['0f3dc8e0370e22357a24020bfe470208'], // sys_scope_privilege/execute/GlideDigest.getSHA256Hex
    operation: 'execute',
    status: 'allowed',
    targetName: 'GlideDigest.getSHA256Hex',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['ebb46de71d496980a293f3e6c5b970c7'], // sys_scope_privilege/execute/ScriptableServiceResultBuilder.setStatus
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultBuilder.setStatus',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['791f5da64f8ed4a6a9626b9dd7dc4780'], // sys_scope_privilege/execute/ScriptableServiceResultBuilder.setBody
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultBuilder.setBody',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['bc9bcf30f9e0e6b306858f1643daf865'], // sys_scope_privilege/execute/ScriptableServiceResultBuilder.setContentType
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultBuilder.setContentType',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['fc10746eb10a349154228009c0410f29'], // sys_scope_privilege/execute/ScriptableServiceResultBuilder.setHeader
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultBuilder.setHeader',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['e2654ba6104c7a3a341c1a2436262c8f'], // sys_scope_privilege/execute/ScriptableServiceResultBuilder.getStreamWriter
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultBuilder.getStreamWriter',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['46dbeba7d56176cafd4fa3c7af20bdb0'], // sys_scope_privilege/execute/ScriptableServiceResultStreamWriter.writeString
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultStreamWriter.writeString',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['813561b44af59268cf10b27bbe670c71'], // sys_scope_privilege/read/sys_user
    operation: 'read',
    status: 'allowed',
    targetName: 'sys_user',
    targetScope: 'global',
    targetType: 'sys_db_object',
})

CrossScopePrivilege({
    $id: Now.ID['59bd07e8b2adbcb2d0ef1528610fea5c'], // sys_scope_privilege/execute/Glide API: scripting
    operation: 'execute',
    status: 'allowed',
    targetName: 'Glide API: scripting',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['20be88bc723695bfdf4018100e365e3b'], // sys_scope_privilege/execute/ResourceSupport
    operation: 'execute',
    status: 'allowed',
    targetName: 'ResourceSupport',
    targetScope: 'global',
    targetType: 'sys_script_include',
})
